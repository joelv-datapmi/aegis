# Architecture

Ripcord is a pnpm monorepo implementing the plan in
`docs/superpowers/plans/2026-12-14-ripcord-build.md`.

## Layout

| Path | Role |
|---|---|
| `apps/mobile` | Expo Android app (official `solana-mobile create --template expo-kit-wallet` scaffold, preserved). Native RN components only, no WebView. |
| `apps/api` | Hono/Node backend. The only place provider API keys exist. |
| `packages/contracts` | zod schemas shared by API and mobile (`Portfolio`, `Position`, `ExitQuote`, SIWS payloads, API errors). |
| `packages/risk-engine` | Pure bigint/decimal-string exit-risk model: constant-product sell with fee, price impact, risk classification, `estimateExit`, `impactAtNotionals`. No floats touch token amounts, fees, or USD values. |
| `packages/solana` | Pure helpers: base58 decode, address validation, canonical SIWS message builder, HTTP Solana RPC client. |
| `packages/ui` | Design tokens extracted from the OpenDesign `assets/ripcord.css`, plus risk-tone helpers. |
| `packages/config` | Shared config placeholder package. |

## Data flow

- Mobile reads/writes go through `apps/mobile/src/features/ripcord/api.ts`
  (`EXPO_PUBLIC_API_URL`, default `http://10.0.2.2:3000` for the Android emulator).
  No secrets are bundled into the mobile app.
- Backend providers (`apps/api/src/providers.ts`): CoinGecko (public/Demo/Analyst —
  Analyst plan uses `pro-api.coingecko.com` + `x-cg-pro-api-key`, Demo uses the
  public host + `x-cg-demo-api-key`), Jupiter Swap v1 (`/quote`, `/swap`), and
  Solana JSON-RPC (`getTokenAccountsByOwner`, `getBalance`,
  `getSignatureStatuses`). CoinGecko GETs are cached 30s with one retry.
- Live portfolio positions carry `source: 'live'`; exit estimates are `null`
  (never `0`) unless pool depth was actually sampled. Missing price/depth yields
  `partial: true` plus warnings.
- Demo fixtures are the exact OpenDesign numbers
  (`apps/mobile/src/features/ripcord/demo-data.ts`, `apps/api/src/demo.ts`),
  always labelled demo in UI and API responses. Demo data is never substituted
  into live screens.

## Invariants (from the plan)

- Estimates are labelled model-based with timestamp/methodology/freshness.
- Only a live Jupiter quote is signable; the app never signs or submits on the
  user's behalf — the wallet signs after explicit review (hold-to-approve).
- Expired quotes disable review until refreshed.
