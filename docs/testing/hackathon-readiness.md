# Hackathon readiness — post-MVP validation report

> **Historical snapshot.** This report predates release signing, the Render deployment and the Aegis rebrand. Its "debug-signed" and "blockers" sections are superseded. It is kept as evidence and is not
> updated. For the current state, read `docs/release/status-report.md`.

Date: 2026-12-15. Scope: validation only — no architecture rebuild, no
redesign of working screens, no fake live data, no mainnet signing/broadcast,
no Seeker hardware claim (no Seeker device owned or used).

## 1. Verified features

- Full demo walkthrough on emulator: onboarding (3 steps) → overview →
  portfolio → token → exit-reality → emergency-exit → liquidity → whale →
  intelligence → wallet, matching OpenDesign headings/figures
  (`docs/testing/screenshots/`).
- Live empty states are honest: whale/liquidity/intelligence show
  "not sampled yet" in live mode; token screen shows `—` for unsampled
  market data (Phase 5 fixes).
- MWA with Fake Wallet on emulator: discovery/connect (fresh authorize after
  disconnect), address display, disconnect, reconnect.
- SIWS end-to-end on device: server nonce → Fake Wallet sign → server
  ed25519 verification → session (`SIWS verified`, Mode: Live).
- Emergency Exit preparation: live Jupiter quote retrieval, swap-transaction
  build via API, Solana Kit decode + re-encode round-trip identical.
- Release APK (multi-ABI) builds, installs, launches standalone; verified no
  API key embedded in the APK.

## 2. Test results

- `npx vitest run packages/risk-engine apps/api` → **31 passed** (13 risk
  engine + 18 API), including this pass's regressions: CG wallet-balances
  fallback + native-SOL dedup, checksummed-case price matching, 401/429
  error preservation, strict 32-byte address validation, alphanumeric nonce,
  expired-nonce and invalid-signature rejection.
- TypeScript clean: `apps/api`, all five packages, `apps/mobile`.
- Android: debug (x86_64) and release (all ABIs) `assemble*` succeed.

## 3. Real provider integration results (CoinGecko Analyst, live)

Endpoint paths verified against official CoinGecko docs (2026-12-15):

| Check | Result |
|---|---|
| Auth/host | Analyst key → `pro-api.coingecko.com` + `x-cg-pro-api-key`; `/health` reports `configured:analyst`. No/bad key on pro host → HTTP 401 `error_code 10002` (surfaced as 401 by our client). |
| Native SOL valuation | `simple/token_price/solana` SOL+USDC batch 200 (SOL $57.03 at test time); native SOL position valued via decimal math ($57 × 125.684 SOL in live test). |
| SPL balances + USD | Public RPC `getTokenAccountsByOwner` is rejected by the default RPC (`Invalid params: String is the wrong size` for every address — reproduced directly), so live portfolio falls back to Analyst `GET /onchain/wallets/{addr}/balances?networks=solana` (200, first page; `balance_raw`/`decimals`/`price_usd`/`value_usd` present; native SOL reported under system-program id — deduped). Fallback is labelled in response `warnings`. |
| Token metadata | `GET /onchain/networks/solana/tokens/{mint}?include=top_pools` 200 — name/symbol/price/FDV + top pool ids and included pool `reserve_in_usd`/volume. |
| Pool/liquidity data | Specific-pool endpoint 200. **Limitation:** raw pool reserves are not wired into the risk engine, so live exit estimates remain honestly `null` (demo/tests only feed `estimateExit` with pools). |
| Top holders | `GET /onchain/networks/solana/tokens/{mint}/top_holders` 200 (Analyst+, Solana supported). |
| Market data | Token attributes carry `price_usd`, `fdv_usd`, 24h volume. Note simple-price vs onchain-price can differ slightly (different sources). |
| Rate limits / caching | Our client caches GETs 30s (repeat token-risk call 82ms → 3ms). 429 → one retry → `RATE_LIMITED` 429 (unit-tested; not live-hammered). Upstream cache headers per docs (30–60s paid). |
| Gated/unavailable handling | 401 preserved (not masked as 502); wallet-balances fallback requires Analyst — with a Demo key it 401s and the RPC error surfaces. No fabricated data in any failure path. |

## 4. Wallet integration results (Fake Wallet, emulator)

- Discovery/connect ✓ (fresh authorization after disconnect; dialog shows
  app name `ripcord://app`, cluster devnet).
- Address display ✓ (`FAfw…8at5`, label "fakewallet account 0").
- Disconnect ✓ (account cleared, "No wallet connected").
- Reconnect ✓ — required fixing the MWA identity URI to `ripcord://app`:
  Fake Wallet crashed (`Expected authority at index 10: ripcord://` in
  `ClientTrustUseCase`) on re-authorization with the old `ripcord://` URI.
- SIWS nonce issuance ✓; message construction ✓ (wallet's signed message
  byte-identical to server reconstruction, captured on device);
  server-side ed25519 verification ✓ (two app bugs fixed en route:
  base64url nonces rejected silently by Fake Wallet → hex nonces;
  kit UTF-8-encodes the MWA base64 signature string → decode as text).
- Rejections (server-side tests): replayed nonce ✓, expired nonce ✓,
  invalid signature ✓, wrong statement ✓, wrong domain ✓ (code path).
- Not tested: real-wallet (Phantom/Seeker wallet) flows — no such wallet or
  device available here. Fake Wallet is a test wallet; devnet account.

## 5. Transaction workflow results (Emergency Exit)

- Correct wallet/mint plumbing: live mode uses the live portfolio position
  (no demo fallback); amount derives in bigint from `balanceRaw`
  (demo BONK raw-balance fixture corrected 1000× and verified on screen).
- Jupiter quote (live, keyless): 1 SOL → 57.021567 USDC, minimum-out
  reflects 1% slippage, `expiresAt` +30s, route/impact labelled.
- Swap build via `POST /v1/exit-transaction` (Fake Wallet address, build
  only): HTTP 200, base64 tx decodes with Solana Kit and re-encodes
  byte-identical. `amountRaw=0` rejected 400.
- Wallet approval flow: demo-mode hold-to-approve simulated path exercised
  on emulator previously; live signing path shares the corrected codec
  calls but was **not signed or broadcast** (rule: no mainnet broadcast
  without explicit human approval; additionally the test account is devnet).
- Tx status polling: implemented (`/v1/transactions/status` + RPC poll);
  not exercised against a broadcast transaction.

## 6. Release build status

- `apps/mobile/android/app/build/outputs/apk/release/app-release.apk`
  (140 MB, ABIs arm64-v8a/armeabi-v7a/x86/x86_64) — **debug-signed**
  (template default). Installs and launches standalone on the emulator.
- No CoinGecko key embedded (byte scan: no match). `.env.example` contains
  placeholders only.
- Store-ready signing: see `docs/release/signing.md` (generate keystore
  outside repo, env-based config, re-verify with apksigner).
- Screenshots: `docs/testing/screenshots/` (actual running app, incl.
  SIWS-verified wallet screen and 320dp small-screen captures).
- Demo script: `docs/release/demo-checklist.md`.

## 7. Known limitations

- Live exit estimates are `null` until pool-reserve sampling is wired
  (CoinGecko pool payloads carry USD reserves; raw-reserve mapping is future
  work, deliberately not faked).
- Default public Solana RPC rejects `getTokenAccountsByOwner` in this
  environment; SPL balances rely on the Analyst wallet-balances fallback
  (first page only). A private RPC key (`SOLANA_RPC_URL`) removes this.
- Greenroom: at <300dp widths some rows remain tight (verified clean at
  320dp); dev-client gear overlay in screenshots is Metro's, not app UI.
- In-memory nonce/session/rate-limit/cache stores are single-instance.
- CORS `*` (dev), debug-signed release APK, web target out of scope.
- Mobile display math uses floats for formatting/sorting only (signing
  amounts are bigint-derived).

## 8. Remaining submission blockers

1. **Store signing** — generate a release keystore and re-sign
   (`docs/release/signing.md`); current APK is debug-signed.
2. **Backend deployment URL** — set `EXPO_PUBLIC_API_URL` to the deployed
   API for device/release runs (emulator default works locally).
3. **Real-wallet pass** — one SIWS + quote-review run in a real wallet
   (Phantom/Seeker wallet) on a real device, with explicit user approval
   before any signing; broadcast only with explicit approval.
4. **(Optional) Jupiter/RPC keys** — raise limits and remove public-RPC
   dependence for live traffic.
5. **Seeker validation** — impossible here (no device); do not claim it.

No Seeker device was used at any point in this validation.
