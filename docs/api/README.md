# API

Hono app in `apps/api/src/app.ts`. Base URL for the emulator:
`http://10.0.2.2:3000` (`EXPO_PUBLIC_API_URL`).

## Endpoints

| Method & path | Description |
|---|---|
| `GET /health` | `{ ok, service, time, providers }` — reports which providers are configured (never keys). `service` is still `ripcord-api`. |
| `GET /v1/demo/portfolio` | OpenDesign demo portfolio, `source: 'demo'`. |
| `GET /v1/wallets/:address/portfolio` | Live portfolio from Solana RPC balances + CoinGecko prices (address must decode to 32 bytes, else `400`). If the RPC token-accounts call fails, falls back to CoinGecko Analyst wallet balances (labelled in `warnings`; first page only) — requires an Analyst key. Exit fields are `null` unless depth was sampled; `partial: true`. Native SOL is valued from its CoinGecko price; totals use decimal-string math. Each position may carry `logoUrl` (token icon from CoinGecko onchain `tokens/multi` `image_url`; keyless uses the public GeckoTerminal API; cached 24 h per mint). It is `null` when unknown; an icon lookup failure adds a warning and never fails the portfolio. (`logoUrl` is not on the deployed Render service until the change is committed and redeployed.) |
| `GET /v1/wallets/:address/dashboard` | Portfolio + risk counts + alerts + exposure. `demo` address returns demo dashboard. |
| `GET /v1/wallets/:address/alerts` | Demo address → demo alerts; any other address → `[]` with `source: 'live-unavailable'` (empty means nothing sampled, not zero risk). |
| `GET /v1/wallets/:address/activity` | Same demo/live contract as alerts. |
| `GET /v1/tokens/:mint/risk` | Demo symbol → demo position + liquidity series; otherwise CoinGecko onchain token payload (`source: 'live'`). |
| `GET /v1/tokens/:mint/exit-quote?amountRaw=&outputMint=&slippageBps=` | Proxies Jupiter `/quote`; `source: 'jupiter-live'`, `expiresAt` = fetched + 30s. |
| `POST /v1/exit-transaction` | Validates `exitTransactionRequestSchema`, fetches a fresh Jupiter quote + swap transaction. Response includes the instruction to review/sign in wallet; the server never signs. |
| `POST /v1/transactions/status` | `{ signature }` → `not-found` / `confirming` / `confirmed` / `failed`. |
| `POST /v1/auth/nonce` | `{ address }` → single-use nonce (5-min expiry), `domain`, `statement`. |
| `POST /v1/auth/verify` | Full SIWS payload → session token (7 days). Domain and statement are enforced server-side; nonce is single-use; expiry checked; ed25519 verified over the canonical message rebuilt from all signed fields (including optional `notBefore`, `requestId`, `resources`). |
| `GET /v1/intelligence/whales` | Demo whale events (`source: 'demo'`). |
| `GET /v1/intelligence/liquidity/:symbol` | Demo liquidity series (`source: 'demo'`). |

## Errors

All errors: `{ error: { code, message } }` with codes such as `VALIDATION`,
`RATE_LIMITED` (120 req/min/IP), `SIWS_DOMAIN`, `SIWS_STATEMENT`, `SIWS_NONCE`,
`SIWS_EXPIRED`, `SIWS_SIGNATURE`, `NO_ROUTE`, `JUPITER_ERROR`,
`COINGECKO_ERROR`, `COINGECKO_UNAVAILABLE`, `INTERNAL`, `NOT_FOUND`.

## Configuration (backend only)

See `.env.example`: `COINGECKO_API_KEY`, `COINGECKO_PLAN` (`demo` | `analyst`),
`JUPITER_API_KEY`, `JUPITER_API_BASE`, `SOLANA_RPC_URL`, `SIWS_DOMAIN`,
`PORT`. The API entrypoint auto-loads `apps/api/.env` then repo-root `.env`
(both git-ignored) via `process.loadEnvFile`; real process env wins. Never
copy backend keys into `apps/mobile/.env`. Without a CoinGecko key, token
icons come from the public GeckoTerminal API (no key needed). As of
2026-12-15 an Analyst
CoinGecko key is configured in the workspace root `.env` (verified live via
`/health` → `configured:analyst` and the onchain token endpoint).
