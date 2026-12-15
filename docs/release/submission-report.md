# Ripcord — submission report (final quality gate)

Date: 2026-12-15. Evidence-first: every "verified" claim below was executed
in this workspace during the submission sprint.

## 1. Final APK

- **Location:** `apps/mobile/android/app/build/outputs/apk/release/app-release.apk`
- **Size:** 146,029,326 bytes (140 MB)
- **SHA-256:** `365f9bb6240e1d9f36dd5b3ff1027d3680c91d1c230436be5d29bb1d5ebe005f`
- **ABIs:** arm64-v8a, armeabi-v7a, x86, x86_64 (multi-ABI, versionName 1.0.0, versionCode 1)
- **Signer:** `CN=Ripcord, OU=Hackathon, O=Ripcord, L=Unknown, ST=Unknown, C=US`
  (cert SHA-256 `89b797baac6de6b033a6aef24721ed16a25222a6b41745a592e763fa198b504d`)
  — release-signed with the env-based config in `build.gradle`; keystore and
  passwords live **outside** the repo (`~/.android/`, mode 600, git-ignored
  patterns added). Never commit them. See `docs/release/signing.md`.
- **Secret scan:** byte scan of all APK entries against the configured
  CoinGecko key → **no match**. Backend secrets are not in the APK.
- **Install/launch:** uninstalled previous build, `adb install` of this APK on
  the emulator, cold launch → onboarding renders from the embedded bundle
  (no Metro). Screenshot: `docs/testing/screenshots/final-release-onboarding.png`.

Rebuild commands:

```bash
set -a; . ~/.android/ripcord-signing.env; set +a
cd apps/mobile/android && ./gradlew :app:assembleRelease
~/Android/build-tools/37.0.0/apksigner verify --print-certs app/build/outputs/apk/release/app-release.apk
```

## 2. Backend deployment URL

**Not publicly deployed — blocker (no hosting credentials in this
environment).** Checked: no Fly/Railway/Vercel/AWS/GCP/Render tokens in env,
no platform CLIs installed (Docker CLI present, daemon unavailable).
Nothing is claimed deployed.

Deploy-ready artefact, locally smoke-verified via the exact production
start path (`pnpm --filter @ripcord/api start`, `PORT=3109`):
`/health` → `configured:analyst`; `/v1/tokens/{SOL}/risk` → live;
`/v1/tokens/{SOL}/exit-quote` → Jupiter live; `/v1/wallets/{holder}/portfolio`
→ live (Analyst fallback, 50 positions). Container: `apps/api/Dockerfile`
(context = repo root). Full steps: `docs/release/deployment.md` — one
command/image-push once a host account + token exist, then smoke-test the
public URL and rebuild the APK with
`EXPO_PUBLIC_API_URL=https://<your-api>` (inlined at bundle time; current APK
uses the emulator default `http://10.0.2.2:3000`).

Local backend for demo/dev: `pnpm dev:api` (keys from root `.env`,
git-ignored; CoinGecko Analyst configured and live-verified).

## 3. Test results (fresh final-gate runs)

- `npx vitest run packages/risk-engine apps/api` → **31 passed** (13 risk
  engine + 18 API), exit 0.
- Typecheck clean (exit 0): `apps/api`, `packages/{risk-engine,contracts,solana,ui,config}`,
  `apps/mobile`.
- Release build: `assembleRelease` BUILD SUCCESSFUL; apksigner verifies
  (above); install + cold launch verified on emulator.
- No deployed-URL smoke test (no deployment — see §2); local prod-start
  smoke above covers the same code path.

## 4. Verified live features

- **CoinGecko Analyst (live):** prices (SOL/USDC), onchain token + top pools
  (incl. `reserve_in_usd`), specific pool, top holders, wallet balances
  (Solana). 401 (missing/bad key) and 429 handling preserved truthfully;
  30s cache verified (82ms → 3ms repeat).
- **Live portfolio:** public RPC rejects `getTokenAccountsByOwner`
  (reproduced for every address/shape) → Analyst wallet-balances fallback
  with labelled warning; native SOL valued; decimal-string totals;
  strict 32-byte address validation (400).
- **Live Exit Reality verdict (Priority 2):** CoinGecko pool payloads carry
  `reserve_in_usd` + token prices but **no raw reserves**, fee is sometimes
  `null`, and top pools are concentrated-liquidity (Raydium CLMM) where the
  constant-product model doesn't apply — reserves cannot be derived
  reliably, so live model estimates remain honestly `null` (asserted in
  tests, warned in API responses). The executable path is the live Jupiter
  quote (verified: 1 SOL → 57.02 USDC, min-out honours slippage, 30s expiry).
- **Wallet (Fake Wallet, emulator):** discovery/connect, disconnect,
  reconnect (identity-URI crash fixed), address display, SIWS sign +
  server verification (hex nonce + signature-text decoding fixes),
  replay/expiry/invalid-signature/wrong-statement rejection tests.
- **Emergency Exit prep:** correct wallet/mint, bigint amounts, live Jupiter
  quote + swap build, Kit decode/re-encode byte-identical. **Nothing was
  signed or broadcast.**
- **UI QA:** all 10 screens captured vs OpenDesign (headings/figures match),
  safe areas fixed, 320dp small-screen collisions fixed, back navigation
  exercised throughout.

## 5. Screenshots

`docs/testing/screenshots/` — onboarding, overview, portfolio, exit-reality,
token, whale, liquidity, emergency-exit (fixed), intelligence, wallet,
SIWS-verified wallet (`p3-verified.png`), live empty states
(`live-whale2.png`, `live-liquidity2.png`), 320dp captures, and
`final-release-onboarding.png` from the signed APK. (Dev-menu gear overlay
visible in some captures is Metro's, not app UI.)

## 6. Demo recording instructions

Use `docs/release/demo-script.md` (60–90s timed beats) with
`docs/release/demo-checklist.md` for setup. Short version: backend running
(`pnpm dev:api`), release APK on emulator/device, Fake Wallet installed for
the wallet segment; call out demo labelling on camera; never claim a
mainnet transaction occurred.

## 7. Remaining limitations

- No public backend deployment yet (credentials needed) — APK defaults to
  emulator-local API URL.
- No live model exit estimates (insufficient raw-reserve data; CLMM pools).
- Wallet validation is Fake Wallet + emulator only. **No real Android
  wallet/device was available (`adb devices` shows only the emulator), and
  no Seeker hardware was used or is claimed.** Real-wallet SIWS/quote-review
  and any signing/broadcast remain pending explicit human approval.
- SPL balances rely on Analyst wallet-balances fallback (first page) while
  the default public RPC rejects token-account queries; a private RPC
  (`SOLANA_RPC_URL`) removes this dependence.
- Single-instance in-memory stores (nonce/session/rate-limit/cache);
  CORS `*` (dev); signing keystore/passwords must be backed up by the owner
  from `~/.android/` (outside repo) — losing them loses update identity.

## 8. Exact submission checklist

- [x] Tests 31/31 + all typechecks clean (fresh runs above)
- [x] Release APK built, signed (CN=Ripcord), scanned (no secrets), checksummed
- [x] APK installed + launched standalone on emulator
- [x] Screenshots of the actual running app (`docs/testing/screenshots/`)
- [x] README (problem, features, architecture diagram, integrations, risk
      engine + limitations, install/build) — judge-readable
- [x] Demo script (60–90s) + recording checklist
- [x] Architecture/security/testing docs current; audit + readiness reports
- [ ] Deploy backend (host account/token → `docs/release/deployment.md`),
      smoke-test public `/health` + portfolio + token-risk + quote endpoints
- [ ] Rebuild APK with `EXPO_PUBLIC_API_URL=https://<deployed-url>`, re-scan,
      re-checksum; test against deployed API from device/emulator
- [ ] Real-wallet pass (Phantom/Seeker wallet on a real device): SIWS +
      quote review; signing/broadcast only with explicit human approval
- [ ] Back up `~/.android/ripcord-release.keystore` + `ripcord-signing.env`
      offline (outside any repo/submission bundle)
- [ ] Rotate the CoinGecko key if the original chat transcript is shared
- [ ] Record demo video per `docs/release/demo-script.md`
