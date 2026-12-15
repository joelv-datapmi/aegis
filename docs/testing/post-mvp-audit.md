# Post-MVP audit — 2026-12-15

> **Historical snapshot.** This audit planned the post-MVP validation pass; its findings were addressed in `docs/testing/hackathon-readiness.md`. It is kept as evidence and is not
> updated. For the current state, read `docs/release/status-report.md`.

Method: read `docs/release/final-report.md` and all `docs/*`, then re-verified
claims against source and by re-running tests (2026-12-15). Report claims were
treated as untrusted until checked. Baseline re-run: **23/23 vitest pass**,
mobile/API/packages typecheck clean (from prior pass; re-run during phases).

## Implemented

- pnpm monorepo: `apps/mobile` (Expo/RN, solana-mobile scaffold preserved),
  `apps/api` (Hono), `packages/{contracts,risk-engine,solana,ui,config}`.
- Risk engine: bigint/decimal constant-product model, classification,
  `estimateExit`, `impactAtNotionals`.
- API: health, demo portfolio, live portfolio/dashboard/alerts/activity,
  token risk, Jupiter exit-quote + exit-transaction build, tx status, SIWS
  nonce/verify (single-use 5-min nonce, domain+statement enforced, ed25519
  verify over canonical message incl. optional signed fields).
- Mobile: onboarding, tabs (overview/portfolio/intelligence/wallet), token,
  exit-reality, emergency-exit, whale-watch, liquidity-pulse, settings,
  tools; demo + live query states; MWA connect, SIWS sign-in, hold-to-approve
  Jupiter sign/send flow.
- Root `.env` (git-ignored, mode 600) holds a CoinGecko **Analyst** key;
  API auto-loads `apps/api/.env` then root `.env` (`apps/api/src/index.ts`).

## Genuinely verified (evidence this workspace)

- 23 unit/integration tests (mocked fetch): risk math incl. zero-liquidity →
  `illiquid` + null exit, fee clamp, classification; API health/demo/live
  portfolio (decimal totals, native SOL valued), Jupiter proxying, SIWS
  round-trip + replay/wrong-statement rejection, CoinGecko demo-host routing.
- TypeScript clean across api, all packages, mobile.
- Android debug APK (x86_64) builds/installs/launches on emulator; onboarding,
  overview, portfolio, token screens render without crashes (screenshots taken
  in the MVP pass).
- CoinGecko Analyst (live, 2026-12-15): `/health` → `configured:analyst`;
  `GET /v1/tokens/:mint/risk` returned real pro-api onchain SOL data.
  (Full endpoint matrix re-validated in Phase 2 of this pass.)

## Mocked (not real integrations)

- All vitest provider/RPC/Jupiter calls use mocked `fetch`.
- Demo portfolio/alerts/whales/liquidity series are static OpenDesign fixtures.
- Emergency Exit in demo mode simulates confirmation locally.

## Unverified

- MWA wallet discovery/connect/sign with a real wallet app (Fake Wallet APK is
  present in `~/.cache/solana-mobile/apks/fakewallet/` but the flow has never
  been driven — Phase 3).
- Live Jupiter quote/swap build against mainnet through the API; signing and
  broadcast (never without explicit human approval — Phase 4 tests preparation
  only).
- SPL/USDC valuation for a real funded wallet; pool-depth sampling for live
  exit estimates (`estimateExit` is only fed in demo/tests; live portfolios
  honestly report `null` exits).
- Multi-ABI / signed release build; root README (missing); screenshots vs
  OpenDesign HTML sources (Phase 6); small-screen and back-navigation QA.
- Seeker hardware: **not owned, never claimed.**

## Critical bugs / security risks found in audit

1. **Live-mode fake figures (financial correctness).** Token screen shows
   hardcoded `-4.8% 24h` / `24h change -4.80%`, `Pool fee tier 0.25%`, BONK
   whale/historical events, and "liquidity sample is recent" — unconditionally,
   including live mode and non-BONK demo tokens. Liquidity/whale screens show
   the demo series in live mode under a banner. Fix in Phase 5: gate to demo,
   `—`/empty states in live.
2. **Float display math in mobile** (overview shares/totals, portfolio sort,
   token meter, demo-only emergency figures). Display/sort only; amounts sent
   for signing derive in bigint. Low risk at realistic magnitudes; noted.
3. **Secrets handling is sound but fragile:** key lives only in git-ignored
   root `.env` (600). It was pasted into chat once — rotation recommended if
   the transcript is shared. API CORS is `*` (dev). In-memory nonce/session/
   rate-limit stores are single-instance.
4. **Release readiness gaps:** no root README, no multi-ABI/release build yet,
   no signing instructions, no screenshots/demo checklist (Phase 7).
5. **Docs drift risk:** `docs/api/README.md` endpoint list duplicates `app.ts`;
   keep in sync when routes change.

No key exposure paths found in mobile bundle code (keys referenced only in
`apps/api`); no secret values found in source (placeholder-only `.env.example`).

## Prioritized validation plan (this pass)

1. **Phase 2 — CoinGecko live matrix** against official docs: host/auth per
   plan, token price (SOL + SPL), onchain token + top pools, top holders,
   wallet balances (expected gated/unsupported on Solana → RPC fallback),
   cache timing, 429/gated error shapes.
2. **Phase 3 — Fake Wallet on emulator:** install cached APK, drive MWA
   connect → SIWS sign → server verify; API-side expiry/replay/invalid-sig
   rejection tests.
3. **Phase 4 — Emergency Exit preparation:** live Jupiter quote + swap build
   via API for a controlled address, Kit decode/encode round-trip; no signing
   or broadcast without explicit approval.
4. **Phase 5 — Financial correctness:** fix live-mode fake figures above;
   regression tests for backend money paths; re-audit display floats.
5. **Phase 6 — UI QA:** emulator screenshots of every screen vs OpenDesign
   HTML (10 screens), long names/large values, small-screen size change,
   back navigation, loading/error/empty states.
6. **Phase 7 — Release:** multi-ABI release build, root README, signing
   instructions, screenshots, demo-recording checklist, limitations/disclaimer.
7. **Completion report:** `docs/testing/hackathon-readiness.md`.
