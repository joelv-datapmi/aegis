# Testing & verification

Last verified 2026-12-15 (this workspace).

## Commands

```bash
npx vitest run packages/risk-engine apps/api   # 23 tests (13 risk-engine + 10 API)
npx tsc --noEmit -p apps/api/tsconfig.json
npx tsc --noEmit -p packages/<pkg>/tsconfig.json   # risk-engine, contracts, solana, ui, config
# mobile (from apps/mobile):
npx tsc --noEmit
```

Root scripts: `pnpm test`, `pnpm typecheck`, `pnpm dev:api`, `pnpm dev:mobile`.

## What the tests cover

- Risk engine: decimal parse/format, constant-product sell (tiny/large/zero/
  invalid), zero-liquidity throws, `estimateExit` market value, missing depth
  → `illiquid` + null exit, extreme position → critical with gap > −100%,
  fees-above-proceeds clamps exit to `0`, position-share elevation in
  `classifyRisk`, monotonic `impactAtNotionals`.
- API (mocked fetch): health, demo portfolio totals/labels, live portfolio
  (RPC + CoinGecko, native SOL valued, decimal totals, exit `null` not zero),
  live alerts/activity are empty (demo never served as live), CoinGecko demo
  key uses the public host + demo header, Jupiter quote proxying, full SIWS
  round-trip incl. `notBefore`/`requestId`/`resources`, wrong-statement
  rejection, nonce replay rejection.

## Android build & emulator (verified 2026-12-15)

```bash
# from apps/mobile/android — single ABI matching the x86_64 AVD:
./gradlew :app:assembleDebug -x lint -PreactNativeArchitectures=x86_64
```

Gotcha: interrupted builds corrupt `.cxx` CMake caches under
`node_modules/.pnpm/**/android/.cxx` (symptom: rotating undefined-symbol link
errors in unrelated modules + `ninja: premature end of file`). Delete those
`.cxx` dirs and `apps/mobile/android/app/build`, then rebuild.

Emulator (`ripcord` AVD, x86_64): install the debug APK, serve the JS bundle
with `npx expo start --dev-client --port 8081` from `apps/mobile`, pick the
discovered server in the dev-client launcher. Verified on-emulator:
cold-start routing (onboarding → demo overview), Portfolio tab, token
drill-down, onboarding hero rendering, safe-area padding.

## Not verified

- Real-wallet SIWS sign-in and live Jupiter sign/send (no wallet/device
  signing performed; logic is unit-tested at the API layer and typechecked).
- Live provider calls with real API keys (tests use mocked fetch; boot smoke
  test used keyless mode).
- Screenshots pixel-compared against OpenDesign.
