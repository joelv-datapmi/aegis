# Testing & verification

Last verified 2026-12-15 (this workspace), after the Aegis rebrand and the
token-icon change.

## Commands

```bash
npx vitest run packages/risk-engine apps/api   # 34 tests (13 risk-engine + 21 API)
npx tsc --noEmit -p apps/api/tsconfig.json
npx tsc --noEmit -p packages/<pkg>/tsconfig.json   # risk-engine, contracts, solana, ui, config
# mobile (from apps/mobile):
npx tsc --noEmit
```

Root scripts: `pnpm test`, `pnpm typecheck`, `pnpm dev:api`, `pnpm dev:mobile`.

Latest run (2026-12-15): 34/34 tests pass; all typechecks (API, five
packages, mobile) exit 0.

## What the tests cover

- Risk engine: decimal parse/format, constant-product sell (tiny/large/zero/
  invalid), zero-liquidity throws, `estimateExit` market value, missing depth
  → `illiquid` + null exit, extreme position → critical with gap > −100%,
  fees-above-proceeds clamps exit to `0`, position-share elevation in
  `classifyRisk`, monotonic `impactAtNotionals`.
- API (mocked fetch): health, demo portfolio totals/labels, live portfolio
  (RPC + CoinGecko, native SOL valued, decimal totals, exit `null` not zero),
  empty-wallet fallback returns 200, live alerts/activity are empty (demo
  never served as live), CoinGecko demo key uses the public host + demo
  header, CoinGecko wallet-balances fallback and native-SOL dedup,
  checksummed-case price matching, 401/429 preserved, strict 32-byte address
  validation, Jupiter quote proxying, full SIWS round-trip incl.
  `notBefore`/`requestId`/`resources`, wrong-statement, replayed-nonce,
  expired-nonce and invalid-signature rejection.
- Token icons: live portfolio attaches `logoUrl` from onchain
  `tokens/multi` (keyless path: GeckoTerminal); placeholder images become
  `null`; a failed icon call adds a warning and still returns the
  portfolio with 200.

## Android build & emulator

```bash
# from apps/mobile/android — single ABI matching the x86_64 AVD:
./gradlew :app:assembleDebug -x lint -PreactNativeArchitectures=x86_64
# release (all ABIs, signed via env — see docs/release/signing.md):
./gradlew :app:assembleRelease
```

Gotcha: interrupted builds corrupt `.cxx` CMake caches under
`node_modules/.pnpm/**/android/.cxx` (symptom: rotating undefined-symbol link
errors in unrelated modules + `ninja: premature end of file`). Delete those
`.cxx` dirs and `apps/mobile/android/app/build`, then rebuild.

Emulator (`ripcord` AVD, x86_64): install the debug APK, serve the JS bundle
with `npx expo start --dev-client --port 8081` from `apps/mobile`, pick the
discovered server in the dev-client launcher. Release APKs embed the bundle
and need no Metro.

Verified on the emulator before the rebrand: cold-start routing, every
screen against OpenDesign, Fake Wallet connect/disconnect/reconnect, SIWS
verified, 320 dp layouts, back navigation. Screenshots:
`docs/testing/screenshots/`.

## Release APK v1.1.0 on the emulator (2026-12-15)

Fresh install, onboarding → demo overview → portfolio → BONK token →
Exit Reality; then live mode → Connect (Fake Wallet) → Sign in with
Solana → **SIWS verified** against `https://ripcord-api.onrender.com`.
CoinGecko attribution and the Seeker rows render. Screenshots:
`docs/screenshots/`.

Bug found and fixed: SIWS verify failed with "Cannot reach Aegis API"
because Android blocks network for an app while the wallet is in front
(`resolv: network access blocked`). `apiJson` now waits for
`AppState === 'active'` and retries once.

## Not verified

- **Refreshed UI in depth.** Small screens (320 dp), long names and the
  emergency-exit flow were not re-checked after the refresh.
- Real-wallet SIWS sign-in and live Jupiter sign/send (Fake Wallet on an
  emulator only; nothing signed or broadcast on mainnet).
- Token icons against the deployed backend (the change is not deployed).
- Seeker hardware (none used or claimed).
