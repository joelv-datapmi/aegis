/** Backend-only provider clients. Keys never leave the server. All failures throw ProviderError; callers never fabricate data. */

export class ProviderError extends Error {
  constructor(public code: string, message: string, public status = 502) { super(message); }
}

export interface Env {
  COINGECKO_API_KEY?: string;
  COINGECKO_PLAN?: string;
  JUPITER_API_KEY?: string;
  JUPITER_API_BASE?: string;
  SOLANA_RPC_URL?: string;
  SIWS_DOMAIN?: string;
  PORT?: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class TtlCache<T> {
  private map = new Map<string, { v: T; exp: number }>();
  constructor(private ttlMs: number) {}
  get(k: string): T | undefined { const e = this.map.get(k); return e && e.exp > Date.now() ? e.v : undefined; }
  set(k: string, v: T) { this.map.set(k, { v, exp: Date.now() + this.ttlMs }); }
}

export class CoingeckoClient {
  private cache = new TtlCache<unknown>(30_000);
  constructor(private env: Env, private fetchFn: typeof fetch = fetch) {}
  get configured() { return this.env.COINGECKO_PLAN ?? 'demo'; }
  private base() { return this.env.COINGECKO_PLAN === 'analyst' ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3'; }
  private headers(): Record<string, string> {
    const h: Record<string, string> = { accept: 'application/json' };
    if (this.env.COINGECKO_API_KEY) {
      h[this.env.COINGECKO_PLAN === 'analyst' ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key'] = this.env.COINGECKO_API_KEY;
    }
    return h;
  }
  async getJson(path: string): Promise<unknown> {
    const cached = this.cache.get(path);
    if (cached !== undefined) return cached;
    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const res = await this.fetchFn(`${this.base()}${path}`, { headers: this.headers(), signal: AbortSignal.timeout(15_000) });
        if (res.status === 429) { lastErr = new ProviderError('RATE_LIMITED', 'CoinGecko rate limited', 429); await sleep(750); continue; }
        if (!res.ok) throw new ProviderError('COINGECKO_ERROR', `CoinGecko ${path} HTTP ${res.status}`, res.status >= 500 ? 502 : res.status);
        const json = await res.json();
        this.cache.set(path, json);
        return json;
      } catch (e) { lastErr = e; if (attempt === 0) await sleep(400); }
    }
    throw lastErr instanceof ProviderError ? lastErr : new ProviderError('COINGECKO_UNAVAILABLE', 'CoinGecko unavailable');
  }
  /** Onchain token data (GeckoTerminal-backed): top pool, reserves, holders endpoints are Analyst+ on Pro. */
  async tokenOnchain(network: string, mint: string): Promise<unknown> {
    return this.getJson(`/onchain/networks/${network}/tokens/${mint}?include=top_pools`);
  }
  async topHolders(network: string, mint: string): Promise<unknown> {
    return this.getJson(`/onchain/networks/${network}/tokens/${mint}/top_holders`);
  }
  /** Solana token prices by contract (Demo/Keyless supported). Returns mint -> usd string map (missing = unknown). */
  async solanaPricesUsd(mints: string[]): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    const unique = [...new Set(mints)];
    if (!unique.length) return out;
    // Keyless/Demo CoinGecko enforces 1 contract address per request (verified live);
    // paid plans allow batching. Fetch sequentially when no key is configured.
    const batch = this.env.COINGECKO_API_KEY ? 30 : 1;
    for (let i = 0; i < unique.length && i < 45; i += batch) {
      const chunk = unique.slice(i, i + batch);
      const q = new URLSearchParams({ contract_addresses: chunk.join(','), vs_currencies: 'usd' });
      const data = (await this.getJson(`/simple/token_price/solana?${q}`)) as Record<string, { usd?: number }>;
      // CoinGecko echoes contract addresses in checksummed case; match case-insensitively.
      const byLower = new Map(Object.entries(data).map(([k, v]) => [k.toLowerCase(), v]));
      for (const m of chunk) { const v = byLower.get(m.toLowerCase())?.usd; if (typeof v === 'number') out.set(m, String(v)); }
    }
    return out;
  }
  /** Wallet balances: Analyst+ endpoint. NOTE: launch networks were EVM (Sep 2026 changelog); Solana support must be verified with the account's plan before relying on it. Caller falls back to Solana RPC. */
  async walletBalances(address: string): Promise<unknown> {
    return this.getJson(`/onchain/wallets/${address}/balances?networks=solana`);
  }
}

export class JupiterClient {
  constructor(private env: Env, private fetchFn: typeof fetch = fetch) {}
  private base() { return (this.env.JUPITER_API_BASE ?? 'https://api.jup.ag/swap/v1').replace(/\/$/, ''); }
  private headers(json = false): Record<string, string> {
    const h: Record<string, string> = { accept: 'application/json' };
    if (json) h['content-type'] = 'application/json';
    if (this.env.JUPITER_API_KEY) h['x-api-key'] = this.env.JUPITER_API_KEY;
    return h;
  }
  async quote(args: { inputMint: string; outputMint: string; amountRaw: string; slippageBps: number }): Promise<Record<string, unknown>> {
    const q = new URLSearchParams({ inputMint: args.inputMint, outputMint: args.outputMint, amount: args.amountRaw, slippageBps: String(args.slippageBps) });
    const res = await this.fetchFn(`${this.base()}/quote?${q}`, { headers: this.headers(), signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new ProviderError(res.status === 400 ? 'NO_ROUTE' : 'JUPITER_ERROR', `Jupiter quote HTTP ${res.status}`, res.status === 400 ? 422 : 502);
    return (await res.json()) as Record<string, unknown>;
  }
  async swap(args: { quoteResponse: unknown; userPublicKey: string }): Promise<Record<string, unknown>> {
    const res = await this.fetchFn(`${this.base()}/swap`, {
      method: 'POST', headers: this.headers(true),
      body: JSON.stringify({ quoteResponse: args.quoteResponse, userPublicKey: args.userPublicKey, wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new ProviderError('JUPITER_SWAP_ERROR', `Jupiter swap build HTTP ${res.status}`, 502);
    return (await res.json()) as Record<string, unknown>;
  }
}
