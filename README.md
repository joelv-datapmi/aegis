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

## Download & try it

- **APK:** [Aegis v1.1.0 (Android, signed release)](https://github.com/joelv-datapmi/ripcord/releases/latest)
  — the APK talks to the deployed backend at `https://ripcord-api.onrender.com`.
- **Wallet:** any Mobile Wallet Adapter wallet, or Solana Mobile's
  [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/tree/main/android/fakewallet)
  on an emulator.
- **Flow to try:** open Aegis → finish onboarding (demo mode) → **Wallet**
  tab → **Connect wallet** → approve in the wallet → **Sign in with
  Solana** → approve → Session shows **SIWS verified** and the app switches
  to live mode with your wallet's portfolio.
- The backend runs on a free tier and may sleep. The app wakes it at
  launch and retries once, so the first request can take up to a minute.

<p>
  <img src="docs/screenshots/aegis-overview.png" width="200" alt="Overview: market value vs estimated exit value" />
  <img src="docs/screenshots/aegis-token.png" width="200" alt="Token intelligence with CoinGecko market data" />
  <img src="docs/screenshots/aegis-exit.png" width="200" alt="Exit Reality: market, model estimate, live quote" />
  <img src="docs/screenshots/aegis-wallet.png" width="200" alt="Wallet connected over Mobile Wallet Adapter with SIWS verified" />
</p>

## How Coingecko API is used

CoinGecko is the market-data core of Aegis. Every call goes through our own
backend (`apps/api`), so **no API key ships in the APK** (byte-scanned) and
none is committed (`.env` is git-ignored; `.env.example` has placeholders).

| What the app shows | CoinGecko endpoint |
|---|---|
| USD value of every holding (paper market value) | `/simple/token_price/solana` |
| Token name, price, FDV, top pools and pool USD depth | `/onchain/networks/solana/tokens/{mint}?include=top_pools` |
| Holder concentration | `/onchain/networks/solana/tokens/{mint}/top_holders` |
| Wallet balances when the public RPC rejects token-account queries | `/onchain/wallets/{addr}/balances?networks=solana` |
| Token icons | `/onchain/networks/solana/tokens/multi/{mints}` (`image_url`) |

The Analyst plan uses `pro-api.coingecko.com` with `x-cg-pro-api-key`.
Responses are cached 30 s (icons 24 h per mint); 401/429 are surfaced
truthfully and prices are never fabricated. Without a key, icons come from
the public GeckoTerminal API, which serves the same onchain data.

**Attribution:** every screen that shows CoinGecko data carries a
"Data provided by CoinGecko" link to coingecko.com, next to the data
(overview, portfolio, token, exit reality, emergency exit).

**Key finding:** CoinGecko pool payloads expose USD depth
(`reserve_in_usd`) but not raw token reserves, fees are sometimes `null`,
and top pools are often concentrated-liquidity. So live *model* estimates
stay honestly unavailable (see Limitations); the executable path is a live
Jupiter quote.

## How Solana Mobile is used

- **Template:** the app is the official
  `npx solana-mobile create` **expo-kit-wallet** template
  (`@solana/kit` + `@wallet-ui/react-native-kit`), extended — not reskinned.
- **Mobile Wallet Adapter:** wallet discovery, authorize, disconnect and
  reconnect. The connected address drives the live portfolio.
- **Sign-In-with-Solana:** the server issues a single-use nonce (5-min
  expiry); the wallet signs the SIWS payload over MWA; the server rebuilds
  the canonical message and verifies ed25519, rejecting replays, expired
  nonces, wrong domains and wrong statements.
- **Signing a real exit:** Emergency Exit fetches a live Jupiter quote,
  the backend builds the unsigned swap, the app decodes it with Kit, and
  the **wallet signs it over MWA** only after a hold-to-approve review.
  The app then broadcasts via RPC and polls confirmation. Aegis never has
  custody and never signs for you.
- **Seeker:** the Wallet screen shows the connected wallet's primary `.skr`
  domain and whether it holds the Seeker Genesis Token (read from mainnet).
- **Verified:** end to end with Fake Wallet on an emulator
  (connect/disconnect/reconnect, SIWS verified). No Seeker hardware was
  used, and no mainnet transaction was signed during testing.

## Why this is a phone app

The product is the moment *before* you sell: you are holding the phone,
deciding whether to exit, and the only way to act is to sign in your
wallet. That loop is phone-native end to end — Mobile Wallet Adapter
talks to the wallet app on the same device, the user approves with a
hold gesture, and the signed swap goes back to be broadcast. On top of
that, the Wallet screen reads the wallet's primary `.skr` name and
whether it holds the Seeker Genesis Token on mainnet, which only exists
on Seeker-class devices.

## Built during the hackathon

Everything in this repo was built during the hackathon, starting from the
official template: the backend, risk engine, all ten screens, SIWS, the
Jupiter exit flow, the Aegis brand and the CoinGecko integration. This is a
new project, not a pre-existing one — the first commit is dated
**14 Dec 2026**, after the 1 Dec cut-off, so the entire app satisfies the
"new work from 1 Dec onwards" rule with nothing to carve out.

## Risk engine

 `constantProductSell`: `out = a·R_out/(R_in+a)` with fee,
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

# Option A — release APK (standalone, no Metro): download from GitHub Releases, then
adb install -r aegis-v1.1.0.apk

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

**Demo video (≤3 min):** <!-- TODO: paste the public YouTube / Loom / X link here before submitting -->
_pending upload — script and shot list: `docs/release/demo-script.md`._

Current screenshots: `docs/screenshots/`. Earlier validation captures
(pre-rebrand UI): `docs/testing/screenshots/`. Recording checklist:
`docs/release/demo-checklist.md`.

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

Current status: `docs/release/status-report.md`. Full evidence:
`docs/testing/post-mvp-audit.md`,
`docs/testing/hackathon-readiness.md`, `docs/release/submission-report.md`.
