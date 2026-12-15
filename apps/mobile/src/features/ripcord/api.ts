import type { Dashboard, Portfolio } from '@ripcord/contracts';
import { AppState } from 'react-native';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3000').replace(/\/$/, '');

export class ApiError extends Error { constructor(public status: number, message: string, public code?: string) { super(message); } }

/**
 * The hosted backend may be asleep (free tier) and take up to ~60 s to wake. Network failures and
 * timeouts get one retry; HTTP errors are never retried. Every endpoint is safe to repeat: none signs
 * or submits anything (the wallet does that), and a repeated nonce request just issues a fresh nonce.
 */
const ATTEMPT_TIMEOUTS_MS = [45_000, 30_000];

/**
 * Recent Android versions block network access for an app while another app (the wallet) is in
 * front. A wallet request resolves while the wallet is still on screen, so wait until Aegis is in
 * the foreground again before sending (at most 30 s, then try anyway).
 */
function untilForeground(): Promise<void> {
  if (AppState.currentState === 'active') return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => { clearTimeout(timer); sub.remove(); resolve(); };
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') done(); });
    const timer = setTimeout(done, 30_000);
  });
}

export async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response | null = null;
  for (const [i, ms] of ATTEMPT_TIMEOUTS_MS.entries()) {
    if (i > 0) await new Promise((r) => setTimeout(r, 1_500));
    await untilForeground();
    try {
      res = await fetch(`${API_URL}${path}`, { headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(ms), ...init });
      break;
    } catch { /* network failure or timeout: try again once */ }
  }
  if (!res) throw new ApiError(0, 'Cannot reach Aegis API. Is the backend running at ' + API_URL + '?', 'OFFLINE');
  const body = (await res.json().catch(() => ({}))) as { error?: { code?: string; message?: string } };
  if (!res.ok) throw new ApiError(res.status, body.error?.message ?? `HTTP ${res.status}`, body.error?.code);
  return body as T;
}

export const fetchLivePortfolio = (address: string) => apiJson<Portfolio>(`/v1/wallets/${address}/portfolio`);
export const fetchLiveDashboard = (address: string) => apiJson<Dashboard>(`/v1/wallets/${address}/dashboard`);
export const fetchExitQuote = (mint: string, amountRaw: string, slippageBps = 100) =>
  apiJson<{ source: string; outAmountRaw: string; minimumOutRaw: string; priceImpactPct: string | null; routeLabel: string | null; fetchedAt: string; expiresAt: string; quoteResponse?: unknown }>(
    `/v1/tokens/${mint}/exit-quote?amountRaw=${amountRaw}&slippageBps=${slippageBps}`);
export const buildExitTransaction = (input: { walletAddress: string; inputMint: string; outputMint: string; amountRaw: string; slippageBps: number }) =>
  apiJson<{ transactionBase64: string; lastValidBlockHeight: number | null; quote: { outAmountRaw: string; minimumOutRaw: string; priceImpactPct: string | null; routeLabel: string | null } }>(
    '/v1/exit-transaction', { method: 'POST', body: JSON.stringify(input) });
export const fetchTxStatus = (signature: string) =>
  apiJson<{ signature: string; status: string }>('/v1/transactions/status', { method: 'POST', body: JSON.stringify({ signature }) });
export const siwsNonce = (address: string) =>
  apiJson<{ nonce: string; issuedAt: string; expirationTime: string; domain: string; statement: string }>('/v1/auth/nonce', { method: 'POST', body: JSON.stringify({ address }) });
export interface SiwsVerifyPayload {
  address: string; domain: string; uri: string; statement: string; version: string; chainId: string;
  nonce: string; issuedAt: string; expirationTime: string; signatureBase64: string;
  notBefore?: string; requestId?: string; resources?: string[];
}
export const siwsVerify = (payload: SiwsVerifyPayload) =>
  apiJson<{ address: string; token: string; expiresAt: string }>('/v1/auth/verify', { method: 'POST', body: JSON.stringify(payload) });

/** Fire-and-forget ping at app launch so a sleeping backend is awake by the time the user needs it. */
export function warmUpApi(): void {
  void fetch(`${API_URL}/health`, { signal: AbortSignal.timeout(70_000) }).catch(() => undefined);
}
