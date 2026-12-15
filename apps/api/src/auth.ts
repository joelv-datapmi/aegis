import { createPublicKey, randomBytes, randomUUID, verify } from 'node:crypto';
import { base58Decode, buildSiwsMessage, isSolanaAddress, type SiwsMessageFields } from '@ripcord/solana';

/** SIWS nonce sessions: single-use, 5-minute expiry, replay-protected. In-memory (single-instance dev); swap for Redis in prod. */
export class SiwsStore {
  private nonces = new Map<string, { address: string; issuedAt: Date; used: boolean }>();
  private sessions = new Map<string, { address: string; exp: number }>();
  issue(address: string): { nonce: string; issuedAt: string; expirationTime: string } {
    // Hex (alphanumeric) nonce: some wallets reject base64url '-'/'_' in SIWS payloads (verified with Fake Wallet).
    const nonce = randomBytes(24).toString('hex');
    const issuedAt = new Date();
    this.nonces.set(nonce, { address, issuedAt, used: false });
    return { nonce, issuedAt: issuedAt.toISOString(), expirationTime: new Date(issuedAt.getTime() + 5 * 60_000).toISOString() };
  }
  consume(address: string, nonce: string) {
    const rec = this.nonces.get(nonce);
    if (!rec) throw new Error('unknown nonce');
    if (rec.used) throw new Error('nonce already used (replay)');
    if (rec.address !== address) throw new Error('nonce address mismatch');
    if (Date.now() - rec.issuedAt.getTime() > 5 * 60_000) throw new Error('nonce expired');
    rec.used = true;
    return rec;
  }
  createSession(address: string): { token: string; expiresAt: string } {
    const token = randomUUID() + '.' + randomBytes(24).toString('base64url');
    const exp = Date.now() + 7 * 24 * 60 * 60_000;
    this.sessions.set(token, { address, exp });
    return { token, expiresAt: new Date(exp).toISOString() };
  }
  validateSession(token: string): string | null {
    const s = this.sessions.get(token);
    return s && s.exp > Date.now() ? s.address : null;
  }
}

const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');
export function verifyEd25519(address: string, message: string, signatureBase64: string): boolean {
  if (!isSolanaAddress(address)) return false;
  const raw = base58Decode(address);
  const der = Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(raw)]);
  const pub = createPublicKey({ key: der, format: 'der', type: 'spki' });
  const sig = Buffer.from(signatureBase64, 'base64');
  if (sig.length !== 64) return false;
  return verify(null, Buffer.from(message, 'utf8'), pub, sig);
}
export function buildMessage(f: SiwsMessageFields) { return buildSiwsMessage(f); }
