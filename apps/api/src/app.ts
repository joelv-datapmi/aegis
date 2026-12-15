import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { z } from 'zod';
import {
  exitTransactionRequestSchema, portfolioSchema, siwsNonceRequestSchema, siwsVerifyRequestSchema,
  type Portfolio, type Position,
} from '@ripcord/contracts';
import { estimateExit, dec, dAdd, dMul, dToString, rawToDecimal, parseRaw } from '@ripcord/risk-engine';

export const SIWS_STATEMENT = 'Sign in to Aegis to link your Solana wallet for exit-risk reads.';
import { buildSiwsMessage, createHttpSolanaRpc, isSolanaAddress } from '@ripcord/solana';
import { CoingeckoClient, JupiterClient, ProviderError, type Env } from './providers.js';
import { demoAlerts, demoLiquiditySeries, demoPortfolio, demoWhales } from './demo.js';
import { SiwsStore, verifyEd25519 } from './auth.js';

interface TokenAccount { mint: string; amount: string; decimals: number; uiAmount: number | null; symbol?: string; name?: string; priceUsd?: string | null }
interface CgWalletBalances { data?: { attributes?: { balances?: Array<{ address: string; symbol?: string; name?: string; decimals?: number; balance_raw?: string; balance?: number | string | null; price_usd?: string | null }> } } }
interface RpcParsed {
  value: Array<{
    account: {
      data: {
        parsed: {
          info: { mint: string; tokenAmount: { amount: string; decimals: number; uiAmount: number | null } };
        };
      };
    };
  }>;
}

export function createApp(env: Env = process.env as Env, deps?: { fetchFn?: typeof fetch; siws?: SiwsStore }) {
  const fetchFn = deps?.fetchFn;
  const cg = new CoingeckoClient(env, fetchFn);
  const jup = new JupiterClient(env, fetchFn);
  const rpc = createHttpSolanaRpc(env.SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com', fetchFn);
  const siws = deps?.siws ?? new SiwsStore();
  const app = new Hono();
  app.use('*', cors({ origin: '*', allowMethods: ['GET', 'POST', 'OPTIONS'] }));
  app.use('*', secureHeaders());

  // fixed-window in-memory rate limiter (per IP), 120/min
  const buckets = new Map<string, { n: number; reset: number }>();
  app.use('*', async (c, next) => {
    const ip = c.req.header('x-forwarded-for') ?? 'local';
    const now = Date.now();
    const b = buckets.get(ip);
    if (!b || b.reset < now) buckets.set(ip, { n: 1, reset: now + 60_000 });
    else if (++b.n > 120) return c.json({ error: { code: 'RATE_LIMITED', message: 'Too many requests' } }, 429);
    await next();
  });

  const err = (c: any, code: string, message: string, status = 400) => c.json({ error: { code, message } }, status as never);
  const providerErr = (c: any, e: unknown) =>
    e instanceof ProviderError ? err(c, e.code, e.message, e.status) : err(c, 'INTERNAL', e instanceof Error ? e.message : 'internal error', 500);

  app.onError((e, c) => providerErr(c, e));
  app.notFound((c) => err(c, 'NOT_FOUND', 'route not found', 404));

  app.get('/health', (c) => c.json({
    ok: true, service: 'ripcord-api', time: new Date().toISOString(),
    providers: { coingecko: env.COINGECKO_API_KEY ? `configured:${env.COINGECKO_PLAN ?? 'demo'}` : 'keyless', jupiter: env.JUPITER_API_KEY ? 'configured' : 'keyless', solanaRpc: env.SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com' },
  }));

  app.get('/v1/demo/portfolio', (c) => c.json(demoPortfolio('demo')));

  async function livePortfolio(address: string): Promise<Portfolio> {
    const warnings: string[] = [];
    let accounts: TokenAccount[];
    let usedCgFallback = false;
    try {
      const parsed = await rpc.rpc<RpcParsed>('getTokenAccountsByOwner', [address, { programId: 'TokenkegQfeZyiNwAJbNbGKPFXCqwBxvWz1FqAcoz' }, { encoding: 'jsonParsed' }]);
      accounts = parsed.value.map((v) => ({
        mint: v.account.data.parsed.info.mint, amount: v.account.data.parsed.info.tokenAmount.amount,
        decimals: v.account.data.parsed.info.tokenAmount.decimals, uiAmount: v.account.data.parsed.info.tokenAmount.uiAmount,
      })).filter((a) => a.amount !== '0');
    } catch (rpcErr) {
      // Fallback: CoinGecko Analyst wallet balances (Solana supported). Real provider data, labelled via warning.
      try {
        const wb = (await cg.walletBalances(address)) as CgWalletBalances;
        const balances = wb.data?.attributes?.balances ?? [];
        usedCgFallback = true;
        warnings.push('Solana RPC token accounts unavailable; balances via CoinGecko Analyst wallet data (first page).');
        accounts = balances
          // CG reports native SOL under the system program id; native SOL is added once below from getBalance.
          .filter((b) => typeof b.address === 'string' && b.address !== '11111111111111111111111111111111' && typeof b.balance_raw === 'string' && b.balance_raw !== '0')
          .map((b) => ({
            mint: b.address, amount: b.balance_raw as string, decimals: b.decimals ?? 0,
            uiAmount: typeof b.balance === 'number' ? b.balance : typeof b.balance === 'string' ? Number(b.balance) : null,
            symbol: b.symbol, name: b.name, priceUsd: b.price_usd ?? null,
          }));
      } catch { throw rpcErr; }
    }
    const sol = await rpc.rpc<{ value: bigint }>('getBalance', [address, { commitment: 'confirmed' }]);
    let prices = new Map<string, string>();
    if (!usedCgFallback) {
      try { prices = await cg.solanaPricesUsd(accounts.map((a) => a.mint)); }
      catch { warnings.push('CoinGecko Solana prices unavailable — market values shown as unknown, not zero.'); }
    } else {
      try { prices = await cg.solanaPricesUsd(['So11111111111111111111111111111111111111112']); }
      catch { /* native SOL price stays unknown rather than guessed */ }
    }
    const now = new Date().toISOString();
    const positions: Position[] = accounts.map((a) => {
      const price = a.priceUsd ?? prices.get(a.mint) ?? null;
      const est = price ? estimateExit({ balanceRaw: a.amount, decimals: a.decimals, priceUsd: price, pools: [], outPriceUsd: null, outDecimals: a.decimals, sampledAt: now }) : null;
      return {
        mint: a.mint, symbol: a.symbol ?? a.mint.slice(0, 4) + '…', name: a.name ?? a.mint, decimals: a.decimals,
        balanceRaw: a.amount, balanceUi: a.uiAmount, priceUsd: price,
        marketValueUsd: est?.marketValueUsd ?? null, estimatedExitUsd: null, exitGapUsd: null, exitGapPct: null,
        priceImpactPct: null, liquidityUsd: null, primaryPool: null, riskLevel: 'unknown' as const,
        source: 'live' as const, sampledAt: now,
        methodology: usedCgFallback
          ? 'CoinGecko Analyst wallet balance (Solana RPC token accounts unavailable); pool depth not sampled, so no exit estimate is claimed.'
          : 'Solana RPC balance; pool depth not sampled for this token, so no exit estimate is claimed.',
      };
    });
    const SOL_MINT = 'So11111111111111111111111111111111111111112';
    if (sol?.value !== undefined && !(usedCgFallback && positions.some((p) => p.mint === SOL_MINT))) {
      const solRaw = BigInt(String(sol.value));
      const solPrice = prices.get('So11111111111111111111111111111111111111112') ?? null;
      positions.unshift({
        mint: 'So11111111111111111111111111111111111111112', symbol: 'SOL', name: 'Solana', decimals: 9,
        balanceRaw: solRaw.toString(), balanceUi: Number(dToString(rawToDecimal(solRaw, 9))), priceUsd: solPrice,
        marketValueUsd: solPrice ? dToString(dMul(rawToDecimal(solRaw, 9), dec(solPrice))) : null, estimatedExitUsd: null, exitGapUsd: null, exitGapPct: null, priceImpactPct: null,
        liquidityUsd: null, primaryPool: null, riskLevel: 'unknown', source: 'live', sampledAt: now,
        methodology: 'Native SOL balance via RPC; exit estimate requires a live Jupiter quote.',
      });
    }
    // Token icons are cosmetic: a failure here never fails the portfolio.
    try {
      const logos = await cg.tokenLogos('solana', positions.flatMap((p) => (p.mint ? [p.mint] : [])));
      for (const p of positions) if (p.mint) p.logoUrl = logos.get(p.mint) ?? null;
    } catch { warnings.push('Token icons unavailable; tickers shown instead.'); }
    const known = positions.filter((p) => p.marketValueUsd !== null);
    const total = known.length ? dToString(known.reduce((a, p) => dAdd(a, dec(p.marketValueUsd as string)), dec('0'))) : null;
    return {
      address, source: 'live', fetchedAt: now, stale: false,
      totalMarketValueUsd: total, totalEstimatedExitUsd: null, exitGapUsd: null, exitGapPct: null,
      positions, partial: true,
      warnings: [
        'Live exit estimates require sampled pool depth or a Jupiter quote per position.',
        'CoinGecko pool payloads expose USD depth but not raw token reserves (top pools are often concentrated-liquidity), so no model exit estimate is claimed in live mode; use a live Jupiter quote.',
        ...warnings,
      ],
    };
  }

  app.get('/v1/wallets/:address/portfolio', async (c) => {
    const address = c.req.param('address');
    if (!isSolanaAddress(address)) return err(c, 'VALIDATION', 'invalid wallet address');
    try {
      const p = await livePortfolio(address);
      portfolioSchema.parse(p);
      return c.json(p);
    } catch (e) { return providerErr(c, e); }
  });

  app.get('/v1/wallets/:address/dashboard', async (c) => {
    const address = c.req.param('address');
    if (address === 'demo') {
      const portfolio = demoPortfolio('demo');
      const riskCounts: Record<string, number> = {};
      for (const p of portfolio.positions) riskCounts[p.riskLevel] = (riskCounts[p.riskLevel] ?? 0) + 1;
      const total = Number(portfolio.totalMarketValueUsd);
      return c.json({ portfolio, riskCounts, alerts: demoAlerts, exposure: portfolio.positions.map((p) => ({ symbol: p.symbol, sharePct: ((Number(p.marketValueUsd) / total) * 100).toFixed(1) })) });
    }
    if (!isSolanaAddress(address)) return err(c, 'VALIDATION', 'invalid wallet address');
    const portfolio = await livePortfolio(address).catch((e) => { throw e; });
    const riskCounts: Record<string, number> = {};
    for (const p of portfolio.positions) riskCounts[p.riskLevel] = (riskCounts[p.riskLevel] ?? 0) + 1;
    return c.json({ portfolio, riskCounts, alerts: [], exposure: [] });
  });

  app.get('/v1/wallets/:address/alerts', (c) => {
    const demo = c.req.param('address') === 'demo';
    return c.json({ alerts: demo ? demoAlerts : [], source: demo ? 'demo' : 'live-unavailable', note: 'Live alerts derive from sampled depth/swaps; empty live list means nothing sampled yet, not zero risk.' });
  });
  app.get('/v1/wallets/:address/activity', (c) => {
    const demo = c.req.param('address') === 'demo';
    return c.json({ events: demo ? demoWhales : [], source: demo ? 'demo' : 'live-unavailable', note: demo ? 'Demo observations. Live activity comes from verified swaps/transfers per provider.' : 'No live activity sampled yet; empty list does not mean zero activity.' });
  });

  app.get('/v1/tokens/:mint/risk', async (c) => {
    const mint = c.req.param('mint');
    const demo = demoPortfolio('demo').positions.find((p) => p.symbol === mint.toUpperCase());
    if (demo) return c.json({ ...demo, liquiditySeries: demoLiquiditySeries, source: 'demo' });
    try {
      const onchain = await cg.tokenOnchain('solana', mint);
      return c.json({ mint, source: 'live', onchain, note: 'Exit estimate requires sampled pool reserves; onchain token payload attached verbatim.' });
    } catch (e) { return providerErr(c, e); }
  });

  app.get('/v1/tokens/:mint/exit-quote', async (c) => {
    const mint = c.req.param('mint');
    const amountRaw = c.req.query('amountRaw') ?? '1000000';
    const outputMint = c.req.query('outputMint') ?? 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
    const slippageBps = Number(c.req.query('slippageBps') ?? 100);
    if (!/^[0-9]+$/.test(amountRaw) || !Number.isInteger(slippageBps) || slippageBps < 1 || slippageBps > 5000) return err(c, 'VALIDATION', 'invalid amountRaw/slippageBps');
    try {
      const q = await jup.quote({ inputMint: mint, outputMint, amountRaw, slippageBps });
      const now = Date.now();
      return c.json({
        source: 'jupiter-live', inputMint: mint, outputMint, amountRaw,
        outAmountRaw: String(q.outAmount ?? ''), minimumOutRaw: String(q.otherAmountThreshold ?? ''),
        outAmountUi: null, minimumOutUi: null,
        priceImpactPct: q.priceImpactPct != null ? String(q.priceImpactPct) : null,
        routeLabel: Array.isArray(q.routePlan) ? (q.routePlan as Array<{ swapInfo?: { label?: string } }>).map((s) => s.swapInfo?.label ?? '?').join(' → ') : null,
        slippageBps, fetchedAt: new Date(now).toISOString(), expiresAt: new Date(now + 30_000).toISOString(),
        quoteResponse: q,
      });
    } catch (e) { return providerErr(c, e); }
  });

  app.post('/v1/exit-transaction', async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = exitTransactionRequestSchema.safeParse(body);
    if (!parsed.success) return err(c, 'VALIDATION', parsed.error.issues.map((i) => i.message).join('; '));
    try {
      const quote = await jup.quote({ inputMint: parsed.data.inputMint, outputMint: parsed.data.outputMint, amountRaw: parsed.data.amountRaw, slippageBps: parsed.data.slippageBps });
      const swap = await jup.swap({ quoteResponse: quote, userPublicKey: parsed.data.walletAddress });
      const tx = String(swap.swapTransaction ?? '');
      if (!tx) return err(c, 'JUPITER_SWAP_ERROR', 'Jupiter returned no transaction');
      const now = Date.now();
      return c.json({
        transactionBase64: tx, lastValidBlockHeight: swap.lastValidBlockHeight ?? null,
        prioritizationFeeLamports: swap.prioritizationFeeLamports ?? null,
        quote: {
          source: 'jupiter-live', inputMint: parsed.data.inputMint, outputMint: parsed.data.outputMint, amountRaw: parsed.data.amountRaw,
          outAmountRaw: String(quote.outAmount ?? ''), minimumOutRaw: String(quote.otherAmountThreshold ?? ''),
          outAmountUi: null, minimumOutUi: null, priceImpactPct: quote.priceImpactPct != null ? String(quote.priceImpactPct) : null,
          routeLabel: Array.isArray(quote.routePlan) ? (quote.routePlan as Array<{ swapInfo?: { label?: string } }>).map((s) => s.swapInfo?.label ?? '?').join(' → ') : null,
          slippageBps: parsed.data.slippageBps, fetchedAt: new Date(now).toISOString(), expiresAt: new Date(now + 30_000).toISOString(), quoteResponse: quote,
        },
        instruction: 'Review in wallet, sign explicitly, then submit. Aegis never signs or submits for the user.',
      });
    } catch (e) { return providerErr(c, e); }
  });

  app.post('/v1/transactions/status', async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as { signature?: string };
    if (!body.signature) return err(c, 'VALIDATION', 'signature required');
    const res = await rpc.rpc<Array<{ confirmationStatus?: string; err?: unknown } | null>>('getSignatureStatuses', [[body.signature], { searchTransactionHistory: false }]);
    const s = res?.[0];
    return c.json({ signature: body.signature, status: !s ? 'not-found' : s.err ? 'failed' : s.confirmationStatus === 'finalized' ? 'confirmed' : 'confirming' });
  });

  app.post('/v1/auth/nonce', async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = siwsNonceRequestSchema.safeParse(body);
    if (!parsed.success) return err(c, 'VALIDATION', 'invalid address');
    const n = siws.issue(parsed.data.address);
    return c.json({ ...n, domain: env.SIWS_DOMAIN ?? 'ripcord.app', statement: SIWS_STATEMENT });
  });

  app.post('/v1/auth/verify', async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = siwsVerifyRequestSchema.safeParse(body);
    if (!parsed.success) return err(c, 'VALIDATION', parsed.error.issues.map((i) => i.message).join('; '));
    const d = parsed.data;
    if (d.domain !== (env.SIWS_DOMAIN ?? 'ripcord.app')) return err(c, 'SIWS_DOMAIN', 'domain mismatch', 401);
    if (d.statement !== SIWS_STATEMENT) return err(c, 'SIWS_STATEMENT', 'statement mismatch', 401);
    try { siws.consume(d.address, d.nonce); } catch (e) { return err(c, 'SIWS_NONCE', e instanceof Error ? e.message : 'nonce error', 401); }
    if (new Date(d.expirationTime).getTime() < Date.now() || new Date(d.issuedAt).getTime() > Date.now() + 60_000) return err(c, 'SIWS_EXPIRED', 'payload expired/not yet valid', 401);
    const message = buildSiwsMessage({
      domain: d.domain, address: d.address, statement: d.statement, uri: d.uri, version: d.version,
      chainId: d.chainId, nonce: d.nonce, issuedAt: d.issuedAt, expirationTime: d.expirationTime,
      notBefore: d.notBefore, requestId: d.requestId, resources: d.resources,
    });
    if (!verifyEd25519(d.address, message, d.signatureBase64)) return err(c, 'SIWS_SIGNATURE', 'signature verification failed', 401);
    const session = siws.createSession(d.address);
    return c.json({ address: d.address, ...session });
  });

  // Whale / liquidity demo intelligence endpoints used by mobile secondary screens in demo mode.
  app.get('/v1/intelligence/whales', (c) => c.json({ events: demoWhales, source: 'demo' }));
  app.get('/v1/intelligence/liquidity/:symbol', (c) => c.json({ symbol: c.req.param('symbol').toUpperCase(), series: demoLiquiditySeries, source: 'demo', depthUsd: '182333', change24hPct: '-8.4' }));

  return app;
}

export type AppType = ReturnType<typeof createApp>;
void dec; void z;
