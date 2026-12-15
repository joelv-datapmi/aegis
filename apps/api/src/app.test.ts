import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import { CoingeckoClient } from './providers.js';
import { SiwsStore } from './auth.js';
import { generateKeyPairSync, sign } from 'node:crypto';

function mockFetch() {
  return vi.fn(async (url: string | URL, init?: RequestInit) => {
    const u = String(url);
    const bodyText = typeof init?.body === 'string' ? init.body : '';
    if (bodyText.includes('getTokenAccountsByOwner') || u.includes('getTokenAccountsByOwner')) {
      return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { value: [
        { account: { data: { parsed: { info: { mint: 'So11111111111111111111111111111111111111112', tokenAmount: { amount: '1000000000', decimals: 9, uiAmount: 1 } } } } } },
      ] } }), { status: 200 });
    }
    if (bodyText.includes('getBalance') || u.includes('getBalance')) return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { value: 2000000000 } }), { status: 200 });
    if (u.includes('/simple/token_price/')) return new Response(JSON.stringify({ so11111111111111111111111111111111111111112: { usd: 200 } }), { status: 200 });
    if (u.includes('/quote')) return new Response(JSON.stringify({ outAmount: '990000', otherAmountThreshold: '980100', priceImpactPct: '0.5', routePlan: [{ swapInfo: { label: 'Raydium' } }] }), { status: 200 });
    if (u.includes('/swap')) return new Response(JSON.stringify({ swapTransaction: 'AAAA', lastValidBlockHeight: 123 }), { status: 200 });
    return new Response('{}', { status: 404 });
  }) as unknown as typeof fetch;
}

const WALLET = '7VHUFJHWu2CuExkJcJrzhQPJ2oygupTWkL2A2For4BmE'; // valid 32-byte base58 pubkey

function fallbackFetch() {
  return vi.fn(async (url: string | URL, init?: RequestInit) => {
    const u = String(url);
    const bodyText = typeof init?.body === 'string' ? init.body : '';
    if (bodyText.includes('getTokenAccountsByOwner')) {
      return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, error: { code: -32602, message: 'Invalid params: String is the wrong size.' } }), { status: 200 });
    }
    if (bodyText.includes('getBalance')) return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { value: 2000000000 } }), { status: 200 });
    if (u.includes('/onchain/wallets/')) {
      return new Response(JSON.stringify({ data: { attributes: { total_value_usd: '1200', total_holdings: 2, balances: [
        { network: 'solana', address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', token_type: 'spl', name: 'USD Coin', symbol: 'USDC', decimals: 6, balance_raw: '1000000000', balance: '1000', price_usd: '1', value_usd: '1000' },
        { network: 'solana', address: '11111111111111111111111111111111', token_type: 'native', name: 'Solana', symbol: 'SOL', decimals: 9, balance_raw: '2000000000', balance: '2', price_usd: '200', value_usd: '400' },
      ] } } }), { status: 200 });
    }
    if (u.includes('/simple/token_price/')) return new Response(JSON.stringify({ so11111111111111111111111111111111111111112: { usd: 200 } }), { status: 200 });
    return new Response('{}', { status: 404 });
  }) as unknown as typeof fetch;
}

describe('aegis api', () => {
  it('health', async () => {
    const app = createApp({}, { fetchFn: mockFetch() });
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    expect((await res.json() as { ok: boolean }).ok).toBe(true);
  });
  it('demo portfolio is labelled demo with totals from design', async () => {
    const app = createApp({}, { fetchFn: mockFetch() });
    const res = await app.request('/v1/demo/portfolio');
    const body = await res.json() as { source: string; totalMarketValueUsd: string; positions: unknown[] };
    expect(body.source).toBe('demo');
    expect(Number(body.totalMarketValueUsd)).toBeCloseTo(24850, 0);
    expect(body.positions).toHaveLength(7);
  });
  it('live portfolio uses RPC + CoinGecko prices, exit null not zero', async () => {
    const app = createApp({}, { fetchFn: mockFetch() });
    const res = await app.request(`/v1/wallets/${WALLET}/portfolio`);
    expect(res.status).toBe(200);
    const body = await res.json() as { source: string; positions: Array<{ estimatedExitUsd: unknown; source: string }> };
    expect(body.source).toBe('live');
    expect(body.positions[0].estimatedExitUsd).toBeNull();
  });
  it('live portfolio attaches token icons from onchain tokens/multi (keyless: GeckoTerminal)', async () => {
    const SOL = 'So11111111111111111111111111111111111111112';
    const base = mockFetch() as unknown as (u: string | URL, i?: RequestInit) => Promise<Response>;
    const fetchFn = vi.fn(async (url: string | URL, init?: RequestInit) => {
      const u = String(url);
      if (u.startsWith('https://api.geckoterminal.com/api/v2/networks/solana/tokens/multi/')) {
        expect(u).toContain(SOL);
        return new Response(JSON.stringify({ data: [{ attributes: { address: SOL, image_url: 'https://coin-images.coingecko.com/coins/images/21629/large/solana.jpg' } }] }), { status: 200 });
      }
      return base(url, init);
    }) as unknown as typeof fetch;
    const app = createApp({}, { fetchFn });
    const body = await (await app.request(`/v1/wallets/${WALLET}/portfolio`)).json() as { positions: Array<{ mint: string; logoUrl?: string | null }> };
    expect(body.positions.every((p) => p.mint !== SOL || p.logoUrl === 'https://coin-images.coingecko.com/coins/images/21629/large/solana.jpg')).toBe(true);
    expect(body.positions.some((p) => p.logoUrl)).toBe(true);
  });
  it('token icons: placeholder images become null and a failed icon call never fails the portfolio', async () => {
    const base = mockFetch() as unknown as (u: string | URL, i?: RequestInit) => Promise<Response>;
    const placeholder = vi.fn(async (url: string | URL, init?: RequestInit) => {
      if (String(url).includes('/tokens/multi/')) return new Response(JSON.stringify({ data: [{ attributes: { address: 'So11111111111111111111111111111111111111112', image_url: 'missing.png' } }] }), { status: 200 });
      return base(url, init);
    }) as unknown as typeof fetch;
    const b1 = await (await createApp({}, { fetchFn: placeholder }).request(`/v1/wallets/${WALLET}/portfolio`)).json() as { positions: Array<{ logoUrl?: string | null }> };
    expect(b1.positions.every((p) => p.logoUrl === null)).toBe(true);
    const failing = vi.fn(async (url: string | URL, init?: RequestInit) => {
      if (String(url).includes('/tokens/multi/')) return new Response('{}', { status: 500 });
      return base(url, init);
    }) as unknown as typeof fetch;
    const res = await createApp({}, { fetchFn: failing }).request(`/v1/wallets/${WALLET}/portfolio`);
    expect(res.status).toBe(200);
    const b2 = await res.json() as { warnings: string[]; positions: unknown[] };
    expect(b2.positions.length).toBeGreaterThan(0);
    expect(b2.warnings).toContain('Token icons unavailable; tickers shown instead.');
  });
  it('exit-quote proxies Jupiter and labels source', async () => {
    const app = createApp({}, { fetchFn: mockFetch() });
    const res = await app.request('/v1/tokens/So11111111111111111111111111111111111111112/exit-quote?amountRaw=1000000');
    const body = await res.json() as { source: string; outAmountRaw: string };
    expect(body.source).toBe('jupiter-live'); expect(body.outAmountRaw).toBe('990000');
  });
  it('SIWS: nonce single-use + ed25519 verify + replay rejected', async () => {
    // Use a known ed25519 keypair; address = base58 of raw public key, computed via a tiny encoder here.
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    const jwk = publicKey.export({ format: 'jwk' }) as { x: string };
    const raw = Buffer.from(jwk.x, 'base64url');
    const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    const toB58 = (bytes: Uint8Array) => {
      let n = BigInt('0x' + Buffer.from(bytes).toString('hex') || '0');
      let s = '';
      while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
      const zeros = bytes.findIndex((b) => b !== 0);
      return '1'.repeat(zeros === -1 ? bytes.length : zeros) + s;
    };
    const address = toB58(raw);
    const app = createApp({ SIWS_DOMAIN: 'ripcord.app' }, { fetchFn: mockFetch() });
    const nonceRes = await app.request('/v1/auth/nonce', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address }) });
    const { nonce, issuedAt, expirationTime } = await nonceRes.json() as { nonce: string; issuedAt: string; expirationTime: string };
    const msg = [
      'ripcord.app wants you to sign in with your Solana account:', address, '', 'Sign in to Aegis to link your Solana wallet for exit-risk reads.', '',
      'URI: ripcord://', 'Version: 1', 'Chain ID: solana:mainnet-beta', `Nonce: ${nonce}`, `Issued At: ${issuedAt}`, `Expiration Time: ${expirationTime}`,
    ].join('\n');
    const sig = sign(null, Buffer.from(msg), privateKey).toString('base64');
    const payload = { address, domain: 'ripcord.app', uri: 'ripcord://', statement: 'Sign in to Aegis to link your Solana wallet for exit-risk reads.', version: '1', chainId: 'solana:mainnet-beta', nonce, issuedAt, expirationTime, signatureBase64: sig };
    const ok = await app.request('/v1/auth/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    expect(ok.status).toBe(200);
    const replay = await app.request('/v1/auth/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    expect(replay.status).toBe(401);
  });
  it('live portfolio values native SOL and totals with decimal math', async () => {
    const app = createApp({}, { fetchFn: mockFetch() });
    const res = await app.request(`/v1/wallets/${WALLET}/portfolio`);
    const body = await res.json() as { totalMarketValueUsd: string; positions: Array<{ symbol: string; marketValueUsd: string | null }> };
    const sol = body.positions.find((p) => p.symbol === 'SOL');
    expect(sol?.marketValueUsd).toBe('400');
    expect(body.totalMarketValueUsd).toBe('600');
  });
  it('live alerts/activity are empty, demo data never served as live', async () => {
    const app = createApp({}, { fetchFn: mockFetch() });
    const addr = WALLET;
    const alerts = await (await app.request(`/v1/wallets/${addr}/alerts`)).json() as { alerts: unknown[]; source: string };
    expect(alerts.alerts).toEqual([]); expect(alerts.source).toBe('live-unavailable');
    const act = await (await app.request(`/v1/wallets/${addr}/activity`)).json() as { events: unknown[]; source: string };
    expect(act.events).toEqual([]); expect(act.source).toBe('live-unavailable');
  });
  it('CoinGecko demo key hits the public base with the demo header', async () => {
    let seenUrl = ''; let seenKey: string | null | undefined;
    const fetchFn = (async (url: string | URL, init?: RequestInit) => {
      seenUrl = String(url); seenKey = new Headers(init?.headers).get('x-cg-demo-api-key');
      return new Response(JSON.stringify({ epjfwdd5aufqssqem2qn1xzybapc8ggkzgwytdt1v: { usd: 1 } }), { status: 200 });
    }) as unknown as typeof fetch;
    const cg = new CoingeckoClient({ COINGECKO_API_KEY: 'demo-key', COINGECKO_PLAN: 'demo' }, fetchFn);
    await cg.solanaPricesUsd(['EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v']);
    expect(seenUrl.startsWith('https://api.coingecko.com/api/v3/')).toBe(true);
    expect(seenKey).toBe('demo-key');
  });
  it('SIWS verifies a full payload incl. notBefore/requestId/resources', async () => {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    const jwk = publicKey.export({ format: 'jwk' }) as { x: string };
    const raw = Buffer.from(jwk.x, 'base64url');
    const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    const toB58 = (bytes: Uint8Array) => {
      let n = BigInt('0x' + Buffer.from(bytes).toString('hex') || '0'); let s = '';
      while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
      const zeros = bytes.findIndex((b) => b !== 0);
      return '1'.repeat(zeros === -1 ? bytes.length : zeros) + s;
    };
    const address = toB58(raw);
    const app = createApp({ SIWS_DOMAIN: 'ripcord.app' }, { fetchFn: mockFetch() });
    const { nonce, issuedAt, expirationTime } = await (await app.request('/v1/auth/nonce', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address }) })).json() as { nonce: string; issuedAt: string; expirationTime: string };
    const extras = { notBefore: issuedAt, requestId: 'req-123', resources: ['ripcord://wallet'] };
    const msg = [
      'ripcord.app wants you to sign in with your Solana account:', address, '', 'Sign in to Aegis to link your Solana wallet for exit-risk reads.', '',
      'URI: ripcord://', 'Version: 1', 'Chain ID: solana:mainnet-beta', `Nonce: ${nonce}`, `Issued At: ${issuedAt}`, `Expiration Time: ${expirationTime}`,
      `Not Before: ${issuedAt}`, 'Request ID: req-123', 'Resources:', '- ripcord://wallet',
    ].join('\n');
    const sig = sign(null, Buffer.from(msg), privateKey).toString('base64');
    const payload = { address, domain: 'ripcord.app', uri: 'ripcord://', statement: 'Sign in to Aegis to link your Solana wallet for exit-risk reads.', version: '1', chainId: 'solana:mainnet-beta', nonce, issuedAt, expirationTime, ...extras, signatureBase64: sig };
    const ok = await app.request('/v1/auth/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    expect(ok.status).toBe(200);
  });
  it('SIWS rejects a payload whose statement is not the issued statement', async () => {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    const jwk = publicKey.export({ format: 'jwk' }) as { x: string };
    const raw = Buffer.from(jwk.x, 'base64url');
    const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    const toB58 = (bytes: Uint8Array) => {
      let n = BigInt('0x' + Buffer.from(bytes).toString('hex') || '0'); let s = '';
      while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
      const zeros = bytes.findIndex((b) => b !== 0);
      return '1'.repeat(zeros === -1 ? bytes.length : zeros) + s;
    };
    const address = toB58(raw);
    const app = createApp({ SIWS_DOMAIN: 'ripcord.app' }, { fetchFn: mockFetch() });
    const { nonce, issuedAt, expirationTime } = await (await app.request('/v1/auth/nonce', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address }) })).json() as { nonce: string; issuedAt: string; expirationTime: string };
    const evil = 'Sign in to EvilApp to drain your wallet.';
    const msg = [
      'ripcord.app wants you to sign in with your Solana account:', address, '', evil, '',
      'URI: ripcord://', 'Version: 1', 'Chain ID: solana:mainnet-beta', `Nonce: ${nonce}`, `Issued At: ${issuedAt}`, `Expiration Time: ${expirationTime}`,
    ].join('\n');
    const sig = sign(null, Buffer.from(msg), privateKey).toString('base64');
    const payload = { address, domain: 'ripcord.app', uri: 'ripcord://', statement: evil, version: '1', chainId: 'solana:mainnet-beta', nonce, issuedAt, expirationTime, signatureBase64: sig };
    const res = await app.request('/v1/auth/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    expect(res.status).toBe(401);
  });
  it('SIWS store rejects expired nonces', () => {
    const store = new SiwsStore();
    const { nonce } = store.issue(WALLET);
    const rec = (store as unknown as { nonces: Map<string, { issuedAt: Date }> }).nonces.get(nonce)!;
    rec.issuedAt = new Date(Date.now() - 6 * 60_000);
    expect(() => store.consume(WALLET, nonce)).toThrow(/expired/);
  });
  it('SIWS rejects an invalid signature', async () => {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    const jwk = publicKey.export({ format: 'jwk' }) as { x: string };
    const raw = Buffer.from(jwk.x, 'base64url');
    const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    const toB58 = (bytes: Uint8Array) => {
      let n = BigInt('0x' + Buffer.from(bytes).toString('hex') || '0'); let s = '';
      while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
      const zeros = bytes.findIndex((b) => b !== 0);
      return '1'.repeat(zeros === -1 ? bytes.length : zeros) + s;
    };
    const address = toB58(raw);
    const app = createApp({ SIWS_DOMAIN: 'ripcord.app' }, { fetchFn: mockFetch() });
    const { nonce, issuedAt, expirationTime } = await (await app.request('/v1/auth/nonce', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address }) })).json() as { nonce: string; issuedAt: string; expirationTime: string };
    const msg = [
      'ripcord.app wants you to sign in with your Solana account:', address, '', 'Sign in to Aegis to link your Solana wallet for exit-risk reads.', '',
      'URI: ripcord://', 'Version: 1', 'Chain ID: solana:mainnet-beta', `Nonce: ${nonce}`, `Issued At: ${issuedAt}`, `Expiration Time: ${expirationTime}`,
    ].join('\n');
    const good = Buffer.from(sign(null, Buffer.from(msg), privateKey));
    good[0] ^= 0xff; // tamper one byte -> invalid signature
    const payload = { address, domain: 'ripcord.app', uri: 'ripcord://', statement: 'Sign in to Aegis to link your Solana wallet for exit-risk reads.', version: '1', chainId: 'solana:mainnet-beta', nonce, issuedAt, expirationTime, signatureBase64: good.toString('base64') };
    const res = await app.request('/v1/auth/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    expect(res.status).toBe(401);
  });
  it('SIWS nonces are alphanumeric (wallet-compatible charset)', async () => {
    const app = createApp({}, { fetchFn: mockFetch() });
    for (let i = 0; i < 5; i += 1) {
      const res = await app.request('/v1/auth/nonce', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address: WALLET }) });
      const { nonce } = await res.json() as { nonce: string };
      expect(nonce).toMatch(/^[A-Za-z0-9]{24,}$/);
    }
  });
  it('live portfolio falls back to CoinGecko wallet balances when RPC token accounts fail', async () => {
    const app = createApp({ COINGECKO_API_KEY: 'test-key', COINGECKO_PLAN: 'analyst' }, { fetchFn: fallbackFetch() });
    const res = await app.request(`/v1/wallets/${WALLET}/portfolio`);
    expect(res.status).toBe(200);
    const body = await res.json() as { source: string; totalMarketValueUsd: string; warnings: string[]; positions: Array<{ symbol: string; marketValueUsd: string | null; balanceRaw: string; estimatedExitUsd: unknown }> };
    expect(body.source).toBe('live');
    expect(body.warnings.join(' ')).toContain('raw token reserves');
    const usdc = body.positions.find((p) => p.symbol === 'USDC');
    expect(usdc?.marketValueUsd).toBe('1000');
    expect(usdc?.balanceRaw).toBe('1000000000');
    const sols = body.positions.filter((p) => p.symbol === 'SOL');
    expect(sols).toHaveLength(1);
    expect(sols[0].marketValueUsd).toBe('400');
    expect(body.totalMarketValueUsd).toBe('1400');
    // Live exit estimates stay honest-unavailable: no raw reserves from CoinGecko pool payloads.
    expect(body.positions.every((p) => p.estimatedExitUsd === null)).toBe(true);
  });
  it('live portfolio with zero holdings succeeds via empty CG fallback (not 500)', async () => {
    const fetchFn = vi.fn(async (url: string | URL, init?: RequestInit) => {
      const u = String(url);
      const bodyText = typeof init?.body === 'string' ? init.body : '';
      if (bodyText.includes('getTokenAccountsByOwner')) return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, error: { code: -32602, message: 'Invalid params: String is the wrong size.' } }), { status: 200 });
      if (bodyText.includes('getBalance')) return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { value: 0 } }), { status: 200 });
      if (u.includes('/onchain/wallets/')) return new Response(JSON.stringify({ data: { attributes: { total_value_usd: '0', total_holdings: 0, balances: [] } } }), { status: 200 });
      if (u.includes('/simple/token_price/')) return new Response(JSON.stringify({ so11111111111111111111111111111111111111112: { usd: 200 } }), { status: 200 });
      return new Response('{}', { status: 404 });
    }) as unknown as typeof fetch;
    const app = createApp({ COINGECKO_API_KEY: 'test-key', COINGECKO_PLAN: 'analyst' }, { fetchFn });
    const res = await app.request(`/v1/wallets/${WALLET}/portfolio`);
    expect(res.status).toBe(200);
    const body = await res.json() as { positions: Array<{ symbol: string }>; totalMarketValueUsd: string };
    expect(body.positions.map((p) => p.symbol)).toEqual(['SOL']);
    expect(body.totalMarketValueUsd).toBe('0');
  });
  it('portfolio rejects a base58 string that does not decode to 32 bytes', async () => {
    const app = createApp({}, { fetchFn: mockFetch() });
    const res = await app.request(`/v1/wallets/${'z'.repeat(44)}/portfolio`);
    expect(res.status).toBe(400);
  });
  it('CoinGecko 429 retries once then surfaces RATE_LIMITED 429', async () => {
    let calls = 0;
    const fetchFn = (async () => { calls += 1; return new Response('{}', { status: 429 }); }) as unknown as typeof fetch;
    const cg = new CoingeckoClient({ COINGECKO_API_KEY: 'k', COINGECKO_PLAN: 'analyst' }, fetchFn);
    await expect(cg.getJson('/simple/token_price/solana?contract_addresses=x&vs_currencies=usd')).rejects.toMatchObject({ status: 429, code: 'RATE_LIMITED' });
    expect(calls).toBe(2);
  });
  it('solanaPricesUsd matches checksummed-case response keys', async () => {
    const fetchFn = (async () => new Response(JSON.stringify({ So11111111111111111111111111111111111111112: { usd: 57.04 }, EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { usd: 1 } }), { status: 200 })) as unknown as typeof fetch;
    const cg = new CoingeckoClient({ COINGECKO_API_KEY: 'k', COINGECKO_PLAN: 'analyst' }, fetchFn);
    const prices = await cg.solanaPricesUsd(['So11111111111111111111111111111111111111112', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v']);
    expect(prices.get('So11111111111111111111111111111111111111112')).toBe('57.04');
    expect(prices.get('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')).toBe('1');
  });
  it('CoinGecko 401 surfaces as 401 ProviderError, not masked as 502', async () => {
    const fetchFn = (async () => new Response(JSON.stringify({ status: { error_code: 10002, error_message: 'API Key Missing' } }), { status: 401 })) as unknown as typeof fetch;
    const cg = new CoingeckoClient({ COINGECKO_API_KEY: 'bad', COINGECKO_PLAN: 'analyst' }, fetchFn);
    await expect(cg.getJson('/simple/token_price/solana?contract_addresses=x&vs_currencies=usd')).rejects.toMatchObject({ status: 401 });
  });
});
