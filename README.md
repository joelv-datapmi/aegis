# Aegis — know what your Solana position is really worth when you sell

Most portfolio apps show the **paper value** of your tokens: last price ×
balance. That number quietly assumes you can sell everything at that price.
For thinly-traded Solana tokens that assumption is wrong — often by 10–40%.
Aegis exists to close that gap.

Aegis is an Android app (Expo/React Native, built for Seeker-class Solana
Mobile devices) plus a small backend. It shows three numbers side by side,
never conflated:

1. **Paper market value** — last price × balance. A reference, not a promise.
2. **Estimated exit value (model)** — what your *full* position size would
   realise against current pool depth, simulated with a constant-product
   model in exact bigint math. Always labelled as a model estimate.
3. **Live executable quote** — a real Jupiter route with exact minimums and
   an expiry. Only this can be signed, and only by you, in your wallet,
   after an explicit hold-to-approve review. Aegis never has custody and
   never signs or broadcasts on your behalf.

…plus whale/liquidity intelligence that separates **observed facts** from
**inference**, so a large transfer is never presented as a sale.

> **Name.** The product was renamed from *Ripcord* to *Aegis* on 2026-12-15.
> Technical identifiers keep the old name on purpose: the Android package
> `com.ripcord.app`, the `ripcord://` URL scheme, the SIWS domain
> `ripcord.app`, the `@ripcord/*` workspace packages, the Render service
> `ripcord-api`, and the release signing key (`CN=Ripcord`). Changing the
> package id or signing key would break updates to installed builds.

> Not financial advice. Estimates are approximations, not guaranteed
> execution prices.

## Features

- **Onboarding** that teaches the paper-vs-realised gap with the actual
  product visuals, then demo mode (exact OpenDesign sample data, always
  labelled) or watch-only wallet connect.
- **Overview / Portfolio** — market vs estimated-exit totals, exit gap,
  risk posture counts (low → critical + illiquid), per-position impact.
- **Token intelligence** — risk evidence, position-vs-depth, market info,
  holder concentration when indexed data exists.
- **Exit Reality** — the three-values view, exit metrics, methodology,
  freshness, and an on-demand live Jupiter quote sheet with countdown and
  expiry lockout.
- **Emergency Exit** — sell 25/50/75/100%, slippage tolerance with worst-case
  minimums, final review, hold-to-approve signing via Mobile Wallet Adapter.
- **Whale Watch / Liquidity Pulse / Intelligence** — observed transfers,
  verified swaps and pool events with fact/inference separation; honest
  empty states in live mode until data is sampled (demo data is *never*
  shown as live).
- **Wallet** — MWA connect/disconnect/reconnect, Sign-In-with-Solana
  (server-issued single-use nonce, ed25519 verified server-side), cluster
  switching, demo/live mode.
- **Token icons** — live positions show the token's icon from CoinGecko
  onchain data. Unknown or failed icons fall back to a ticker badge; an
  icon failure never fails the portfolio.
- **Brand & launch** — Aegis "Gap" mark, adaptive/themed Android icons, and
  a ~0.9 s animated splash that respects Reduce Motion (`branding/`).

## Architecture

```mermaid
flowchart LR
  subgraph Android["Android app (Expo / RN)"]
    UI["Screens: overview · portfolio · token<br/>exit-reality · emergency · whale · liquidity"]
    MWA["Mobile Wallet Adapter<br/>(wallet-ui / Solana Kit)"]
    UI --> MWA
  end
  subgraph API["Backend (Hono / Node) — holds ALL secrets"]
    R["REST API<br/>/health · portfolio · token risk<br/>exit-quote · exit-transaction · SIWS"]
    RE["risk-engine<br/>bigint constant-product model"]
    R --> RE
  end
  CG["CoinGecko (Analyst)<br/>prices · onchain tokens/pools · holders<br/>wallet balances"]
  JUP["Jupiter Swap v1<br/>quote + swap build (unsigned)"]
  RPC["Solana JSON-RPC<br/>balances · tx status"]
  UI -- "HTTPS (EXPO_PUBLIC_API_URL)" --> R
  R --> CG
  R --> JUP
  R --> RPC
  MWA -. "user approves in wallet" .-> UI
```

| Path | What |
|---|---|
| `apps/mobile` | Expo/React Native Android app (solana-mobile scaffold preserved). Native components only, no WebView. |
| `apps/api` | Hono backend (`apps/api/Dockerfile` included) — the only place provider keys live. |
| `packages/contracts` | Shared zod schemas (API ↔ mobile). |
| `packages/risk-engine` | Pure bigint/decimal exit-risk model — no floats on money paths. |
| `packages/solana` | Base58, canonical SIWS message builder, RPC client. |
| `packages/ui` | OpenDesign design tokens: colours, spacing, radius, font families (Geist / Inter / Geist Mono) and the text ramp. |
| `branding/` | Aegis brand system: guidelines, master SVGs, icon sources and the generator script. |

## How the integrations work

**CoinGecko (Analyst plan, backend-only).** Server-side clients call
`pro-api.coingecko.com` with `x-cg-pro-api-key` (Demo keys use the public
host). Used for USD prices (`/simple/token_price/solana`), onchain token +
top-pool data (`/onchain/networks/solana/tokens/{mint}?include=top_pools`),
top holders, and — as a labelled fallback when the public RPC rejects
token-account queries — wallet balances (`/onchain/wallets/{addr}/balances`,
whose payload carries `balance_raw`, decimals and USD values). Responses are
cached 30s; 401/429 surface truthfully (never fabricate prices). Token
icons come from onchain `tokens/multi` (`image_url`); without a key the
backend uses the public GeckoTerminal API, which serves the same data.
Icons are cached 24 h per mint. **Key
validation finding:** CoinGecko pool payloads expose USD depth
(`reserve_in_usd`) but not raw token reserves, fees are sometimes `null`,
and top pools are often concentrated-liquidity — so live *model* estimates
stay honestly unavailable (see Limitations); the executable path is Jupiter.

**Solana Mobile / MWA.** The app uses `@wallet-ui/react-native-kit` +
`@solana/kit`: wallet discovery/authorization through Mobile Wallet Adapter,
SIWS via the wallet-standard payload (server nonce → wallet signs → server
rebuilds the canonical message and verifies ed25519, with replay/expiry
protection), and Jupiter transactions decoded with Kit, signed only in the
wallet after hold-to-approve review, then broadcast via RPC with
confirmation polling. Verified end-to-end with Fake Wallet on the emulator
(connect/disconnect/reconnect, SIWS verified). No Seeker hardware was used —
we don't own a Seeker, and we don't claim otherwise.

**Risk engine.** `constantProductSell`: `out = a·R_out/(R_in+a)` with fee,
integer floor division; `estimateExit` composes market value, model exit,
gap and impact from decimal strings scaled by token decimals. Zero/missing
depth → `illiquid` + `null` exit (never zero). Fees above proceeds clamp the
estimate at 0. Limitations: constant-product only (CLMM pools are *not*
modelled — hence no live estimates), single deepest pool, no routing split,
no MEV/slippage simulation beyond the stated fee/slippage inputs.

## Quickstart

Prerequisites: Node 24, pnpm, JDK 17, Android SDK + emulator or device.

```bash
pnpm install
cp .env.example .env        # optional keys; app runs keyless for demo/dev
pnpm dev:api                # backend on :3000 (emulator: http://10.0.2.2:3000)

# Option A — release APK (standalone, no Metro): already-built artifact at
#   apps/mobile/android/app/build/outputs/apk/release/app-release.apk
adb install -r apps/mobile/android/app/build/outputs/apk/release/app-release.apk

# Option B — dev client + Metro
cd apps/mobile/android && ./gradlew :app:assembleDebug -x lint -PreactNativeArchitectures=x86_64
adb install -r app/build/outputs/apk/debug/app-debug.apk
# from apps/mobile: npx expo start --dev-client --port 8081 → pick the server in the launcher
```

## Build & test

```bash
npx vitest run packages/risk-engine apps/api                     # 34 tests (13 risk-engine + 21 API)
npx tsc --noEmit -p apps/api/tsconfig.json
npx tsc --noEmit -p apps/mobile/tsconfig.json
cd apps/mobile/android && ./gradlew :app:assembleRelease         # release-signed via env (docs/release/signing.md)
```

## Screenshots & demo

Actual running-app screenshots: `docs/testing/screenshots/` (incl.
SIWS-verified wallet screen and small-screen captures). **These were taken
before the Aegis rebrand and UI refresh;** they show the old name and
styling and need to be retaken. 60–90s demo script:
`docs/release/demo-script.md`. Record with `docs/release/demo-checklist.md`.

## Configuration

Backend env — see `.env.example` and `docs/release/deployment.md`
(`COINGECKO_API_KEY`/`_PLAN`, `JUPITER_API_KEY`, `SOLANA_RPC_URL`,
`SIWS_DOMAIN`, `PORT`), auto-loaded from git-ignored `.env` files; process
env wins. Mobile: `EXPO_PUBLIC_API_URL` (public only; default
`http://10.0.2.2:3000` emulator). **No backend secret is ever bundled into
the APK** (byte-scan verified).

## Limitations & honest status

- Live model exit estimates are `null` (CoinGecko lacks raw reserves;
  top pools often CLMM) — exits go through live Jupiter quotes instead.
- Default public RPC rejects `getTokenAccountsByOwner` in our tests; SPL
  balances use the Analyst wallet-balances fallback (first page).
- Verified with Fake Wallet on an emulator only — **no real wallet, no
  Seeker device, no mainnet signing/broadcast** in validation.
- Backend deployed at https://ripcord-api.onrender.com (Render free tier —
  may spin down when idle; see `docs/release/deployment.md`). Release APK is
  signed with a locally generated key kept outside the repo
  (`docs/release/signing.md`) and embeds the deployed API URL.
- The rebrand, UI refresh and token icons are **not committed yet**. The
  deployed backend therefore does not return `logoUrl`, and the current
  release APK was built before the token-icon change. See
  `docs/release/status-report.md`.

Current status: `docs/release/status-report.md`. Full evidence:
`docs/testing/post-mvp-audit.md`,
`docs/testing/hackathon-readiness.md`, `docs/release/submission-report.md`.
