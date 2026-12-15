# Aegis — final report

> **Historical snapshot.** This report covers the first MVP pass (23 tests, before git, release signing and deployment). It is kept as evidence and is not
> updated. For the current state, read `docs/release/status-report.md`.

Plan: `docs/superpowers/plans/2026-12-14-ripcord-build.md`. Executed inline
(superpowers `executing-plans` + `test-driven-development`) continuing from
the prior session's Tasks 1–3 implementation, then verified and fixed.

## Task status

| # | Task | Status |
|---|---|---|
| 1 | Monorepo + contracts / risk-engine / solana / ui packages | Done (pre-existing; verified by tests + typecheck). Risk engine: 13 tests pass. |
| 2 | `apps/api` Hono endpoints, providers, SIWS auth | Done + hardened this pass (see Fixes). API: 10 tests pass. Boot smoke test passed (`/health`, `/v1/demo/portfolio`, `/v1/auth/nonce`). |
| 3 | Mobile: 10 screens, demo/live states, MWA + SIWS sign flow | Done + hardened this pass. `tsc --noEmit` clean. Emulator-verified: onboarding, overview, portfolio, token drill-down. |
| 4 | Verify: vitest, API tests, mobile typecheck, Android build + emulator | Done. 23/23 tests, all package typechecks clean, `assembleDebug` (x86_64) succeeds, app installed and launched on the `ripcord` AVD. |
| 5 | Docs + final report | This file + `docs/{architecture,api,security,testing,development,design}`. |

## Fixes made this pass (each backend fix RED→GREEN)

1. **SIWS end-to-end alignment.** Server now accepts and verifies all signed
   fields (`notBefore`, `requestId`, `resources`) and enforces the issued
   statement; mobile sends the server domain (was scaffold `ripcord-scaffold`
   vs server `ripcord.app` mismatch), a 300s payload expiry (was 60s vs the
   server's 5-minute nonce), and forwards every signed field. Tests:
   full-payload verify, wrong-statement rejection.
2. **CoinGecko base URL.** Demo keys previously hit `pro-api.coingecko.com`
   (now: Analyst plan → pro host + pro header; Demo/keyless → public host,
   Demo key → `x-cg-demo-api-key`). Test asserts host + header.
3. **Live portfolio SOL valuation.** Native SOL market value was hardcoded
   `null` and totals summed with floats; now valued via decimal-string math
   and totals computed with `dAdd`. Test asserts SOL $400 / total $600 on the
   mocked RPC+price fixture.
4. **Risk engine edges.** `classifyRisk` position-share elevation was
   unreachable for moderate impacts (now elevates); `estimateExit` clamps
   exit at 0 when fees exceed proceeds (gap never below −100%). Tests added.
5. **Live alerts/activity** previously returned demo arrays for any address;
   now demo only for the `demo` address, empty + `live-unavailable` otherwise.
6. **Mobile demo/live mixing.** Emergency Exit always used demo positions
   (live mode would have built a sale from demo balances/mints) and derived
   `amountRaw` with floats; Exit Reality fell back to demo in live mode;
   Intelligence showed demo alerts under a "live alerts are empty" banner.
   All now mode-correct: live uses the live portfolio (empty states when
   absent), amounts derive in bigint from `balanceRaw`, and live Emergency
   Exit displays the actual Jupiter quote (refresh refetches).
7. **Solana Kit codec direction.** In kit 8.x, `getBase64Encoder().encode`
   takes a base64 string → bytes and `getBase64Decoder().decode` takes bytes
   → base64 string (verified by executing the installed kit). Emergency
   Exit's transaction decode/encode pair was inverted and would throw at
   signing time; corrected. Wallet SIWS keeps decoder(bytes) → base64.
8. **Cold-start routing.** No index route existed, so `/` matched nothing
   ("Unmatched Route" on emulator). Added `src/app/index.tsx` redirect
   registered in both stacks (onboarding ↔ overview).
9. **Layout.** `Screen` non-scroll variant now gets `flex: 1` (onboarding
   hero was collapsing to 0 height) and safe-area top padding (content
   overlapped the status bar under edge-to-edge).

## Rulings

- **No git repository exists in this workspace** (no `.git` at any level), so
  the plan's branch/commit steps were adapted: work proceeded in place, no
  commits made. Cost: no history from this pass; initialise git when ready.
- **SIWS expiry/domain alignment** (300s, server-issued domain) — cost: the
  scaffold Tools sign-in example also uses the new defaults; harmless.
- **Single-ABI Android build** (`-PreactNativeArchitectures=x86_64`) to match
  the emulator AVD after cleaning corrupt `.cxx` caches — cost: multi-ABI and
  release builds remain unverified.
- **Live-empty secondary screens** show empty states/banners instead of demo
  fallbacks — cost: whale/liquidity live views are sparse until live sampling
  is implemented (explicitly labelled when demo series are shown).

## Verified

- `npx vitest run packages/risk-engine apps/api` → **23 passed**.
- Typecheck clean: `apps/api`, all five packages, `apps/mobile`.
- API boot smoke: `/health`, demo portfolio (source `demo`, $24,850.00, 7
  positions), SIWS nonce issuance.
- Android: debug APK builds and installs; on-emulator cold start reaches
  onboarding, demo entry reaches Overview ($24,850.00 / $22,410.00 / −9.8%),
  Portfolio tab and BONK token screen render; no crashes observed.

## Not verified (deferred)

- Real-wallet SIWS sign-in and live Jupiter sign/send with a funded wallet
  (no Fake Wallet run; API-side SIWS/Jupiter logic is unit-tested).
- Live provider calls under Jupiter/Solana-RPC keys (tests use mocked fetch;
  boot smoke was keyless). Addendum 2026-12-15: a CoinGecko Analyst key was
  configured in the root `.env` and verified live — `/health` reports
  `configured:analyst` and `GET /v1/tokens/:mint/risk` returned real pro-api
  onchain data. Jupiter and Solana RPC remain keyless/public.
- Multi-ABI / signed release Android build.
- Pixel-level comparison of screens against the OpenDesign source.

## Deferred minors

- In-memory nonce/session/rate-limit/provider caches are single-instance;
  move to shared storage for production.
- CORS `*` is a development setting.
- `impactAtNotionals` throws on a zero price (no current caller).
- Jupiter `expiresAt` in the API is a fixed 30s client convention (Jupiter
  does not return a TTL); mobile countdowns are 30s (Exit Reality) and 45s
  (Emergency Exit).
- Web bundling (`GET /` on Metro) errors on `react-native-web` imports —
  out of scope for the Android target; Android bundle succeeds.
