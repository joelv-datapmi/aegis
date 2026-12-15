/** Pure helpers shared by API (Node) and mobile. No wallet SDK imports here. */

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const B58_MAP = new Map([...B58].map((c, i) => [c, i]));

export function base58Decode(input: string): Uint8Array {
  let zeros = 0;
  while (zeros < input.length && input[zeros] === '1') zeros += 1;
  const bytes: number[] = [];
  for (const ch of input.slice(zeros)) {
    const v = B58_MAP.get(ch);
    if (v === undefined) throw new Error('invalid base58 character');
    let carry = v;
    for (let i = bytes.length - 1; i >= 0; i -= 1) {
      const n = bytes[i] * 58 + carry;
      bytes[i] = n & 0xff;
      carry = n >> 8;
    }
    while (carry > 0) { bytes.unshift(carry & 0xff); carry >>= 8; }
  }
  return new Uint8Array([...new Uint8Array(zeros), ...bytes]);
}

export function isSolanaAddress(s: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s) && base58Decode(s).length === 32;
}

export function ellipsify(address: string, head = 4, tail = 4): string {
  return address.length > head + tail ? `${address.slice(0, head)}…${address.slice(-tail)}` : address;
}

export interface SiwsMessageFields {
  domain: string; address: string; statement: string; uri: string; version: string;
  chainId: string; nonce: string; issuedAt: string; expirationTime: string;
  notBefore?: string; requestId?: string; resources?: string[];
}

/** Canonical Sign-In with Solana text reconstructed for signature verification. */
export function buildSiwsMessage(f: SiwsMessageFields): string {
  const lines = [
    `${f.domain} wants you to sign in with your Solana account:`,
    f.address,
    '',
    f.statement,
    '',
    `URI: ${f.uri}`,
    `Version: ${f.version}`,
    `Chain ID: ${f.chainId}`,
    `Nonce: ${f.nonce}`,
    `Issued At: ${f.issuedAt}`,
  ];
  if (f.expirationTime) lines.push(`Expiration Time: ${f.expirationTime}`);
  if (f.notBefore) lines.push(`Not Before: ${f.notBefore}`);
  if (f.requestId) lines.push(`Request ID: ${f.requestId}`);
  if (f.resources?.length) { lines.push('Resources:'); for (const r of [...f.resources].sort()) lines.push(`- ${r}`); }
  return lines.join('\n');
}

export interface SolRpcClient {
  rpc<T>(method: string, params: unknown[]): Promise<T>;
}
export function createHttpSolanaRpc(url: string, fetchFn: typeof fetch = fetch): SolRpcClient {
  let id = 1;
  return {
    async rpc(method, params) {
      const res = await fetchFn(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: id++, method, params }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) throw new Error(`Solana RPC ${method} HTTP ${res.status}`);
      const body = await res.json() as { result?: unknown; error?: { message: string } };
      if (body.error) throw new Error(`Solana RPC ${method}: ${body.error.message}`);
      return body.result as never;
    },
  };
}
