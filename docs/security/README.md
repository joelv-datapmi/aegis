# Security notes

- **Custody:** Ripcord never holds keys. The mobile wallet (MWA) signs; the
  backend only builds unsigned Jupiter transactions. Emergency Exit requires a
  hold-to-approve gesture and shows the quote values before signing.
- **Secrets:** `COINGECKO_API_KEY` / `JUPITER_API_KEY` are backend-only
  (`.env.example`). Mobile bundles only `EXPO_PUBLIC_API_URL`.
- **SIWS:** Server-issued nonce is single-use with a 5-minute expiry
  (`apps/api/src/auth.ts`). Verify enforces the expected domain
  (`SIWS_DOMAIN`, default `ripcord.app`) and the exact issued statement,
  checks payload expiry/issued-at skew, rebuilds the canonical SIWS message
  from all signed fields (`packages/solana`), and verifies ed25519. Replay of
  a consumed nonce is rejected. Sessions are in-memory (single-instance dev);
  use Redis/shared storage for multi-instance production.
- **Mobile sign-in alignment:** the payload domain comes from the server
  nonce response, expiry is 300s to match the nonce window, and all signed
  fields (`notBefore`, `requestId`, `resources`) are forwarded to verify.
  The wallet-kit returns raw signature bytes; `@solana/kit` codec direction
  (decoder: bytes → base64 string) is verified against the kit 8.x runtime.
- **Rate limiting:** fixed-window 120 req/min per IP (`x-forwarded-for` or
  `local`) in `apps/api/src/app.ts`. Behind a proxy, ensure the forwarded
  header is set by your proxy only.
- **Data honesty:** missing depth/price → `null` + `partial`, never zero.
  Demo data is labelled everywhere and never served as live data.
- **Known limits:** in-memory rate-limit buckets, nonce/session stores, and
  provider caches are per-process. CORS is `*` for local development; scope
  `origin` before exposing the API publicly.
