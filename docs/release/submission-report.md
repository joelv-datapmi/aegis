# Aegis — submission report (final quality gate)

Date: 2026-12-15. Evidence-first: every "verified" claim below was executed
in this workspace during the submission sprint.

> **Update (2026-12-15, evening).** This report describes the build as of
> commit `c8006b5`, before the Aegis rebrand. That APK (SHA-256
> `473d16d0…`) is kept at
> `apps/mobile/android/app/build/outputs/apk/release-pre-aegis/`. A newer
> Aegis release APK has since been built, and the test count is now 34.
> For the current state, read `docs/release/status-report.md`.

## 1. Final APK

- **Location:** `apps/mobile/android/app/build/outputs/apk/release/app-release.apk`
- **Size:** 146,029,162 bytes (140 MB)
- **SHA-256:** `473d16d054fddf70c8c4bfd420e66748b7d373f8705491b583abe5f5a11ff35a`
- **API baked in:** `EXPO_PUBLIC_API_URL=https://ripcord-api.onrender.com`
  (verified present in the APK JS bundle; emulator default absent)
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

**Deployed on Render (2026-12-15): https://ripcord-api.onrender.com**

- Service: `ripcord-api` (`srv-dcge120473hc73a0ee9g`), workspace
  "JOEL's workspace" (`tea-dcgdob3ncjis738h10pg`)
- Runtime: Docker (`apps/api/Dockerfile`, context = repo root), plan **free**,
  region **singapore**, health check `/health`, auto-deploy on commit
  (first auto-deploy did not fire; redeploys triggered via the Render MCP)
- Repo: https://github.com/joelv-datapmi/ripcord (made public for Render's
  git fetch; no secrets in git — `.env` git-ignored and verified untracked)
- Env vars configured in Render (names only): `COINGECKO_API_KEY`,
  `COINGECKO_PLAN=analyst`, `NODE_ENV=production`, `SOLANA_RPC_URL`,
  `SIWS_DOMAIN=ripcord.app`
- Deploys: `dep-dcge12o473hc73a0eg50` (first, live) and
  `dep-dcge8sugekts73enbsv0` (empty-wallet fallback fix, live)
- Production verification (all against the public URL): `/health` 200
  `configured:analyst`; `/v1/tokens/{SOL}/risk` 200 live (SOL, 3 top pools);
  `/v1/tokens/{SOL}/exit-quote` 200 Jupiter-live (1 SOL → 55.09 USDC);
  `/v1/wallets/{holder}/portfolio` 200 live (50 positions, SOL valued,
  labelled warnings); invalid address → 400; unknown route → 404; CORS
  preflight → 204 + `access-control-allow-origin: *`; response bodies
  scanned — no secret values present.
- APK now embeds this URL (verified in bundle; emulator default gone).

Local backend for demo/dev: `pnpm dev:api` (keys from root `.env`,
git-ignored; CoinGecko Analyst configured and live-verified).

## 3. Test results (fresh final-gate runs)

- `npx vitest run packages/risk-engine apps/api` → **31 passed** (13 risk
  engine + 18 API), exit 0.
- Typecheck clean (exit 0): `apps/api`, `packages/{risk-engine,contracts,solana,ui,config}`,
  `apps/mobile`.
- Release build: `assembleRelease` BUILD SUCCESSFUL; apksigner verifies
  (above); install + cold launch verified on emulator.
- Deployed-URL smoke tests: see §2 (all 200, errors 400/404 correct,
  CORS 204). Tests: 32 passed after the empty-wallet fallback fix
  (13 risk-engine + 19 API).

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

- Deployed backend is on Render's **free** instance type (spins down when
  idle; first request after idle is slow). Auto-deploy on push did not fire
  for the first redeploy — triggered manually via MCP; watch for this.
- Repo was made **public** so Render could fetch it without git credentials;
  no secrets are in git (verified untracked `.env`/keystore).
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

- [x] Tests 32/32 + all typechecks clean (fresh runs above)
- [x] Release APK built, signed (CN=Ripcord), scanned (no secrets), checksummed
- [x] APK installed + launched standalone on emulator
- [x] Screenshots of the actual running app (`docs/testing/screenshots/`)
- [x] README (problem, features, architecture diagram, integrations, risk
      engine + limitations, install/build) — judge-readable
- [x] Demo script (60–90s) + recording checklist
- [x] Architecture/security/testing docs current; audit + readiness reports
- [x] Backend deployed to Render (https://ripcord-api.onrender.com), public
      `/health` + portfolio + token-risk + quote endpoints smoke-tested (§2)
- [x] APK rebuilt with `EXPO_PUBLIC_API_URL=https://ripcord-api.onrender.com`,
      re-scanned, re-checksummed; SIWS + live portfolio tested in-app against
      the deployed API (`final-deployed-siws.png`, `final-deployed-overview.png`)
- [ ] Real-wallet pass (Phantom/Seeker wallet on a real device): SIWS +
      quote review; signing/broadcast only with explicit human approval
- [ ] Back up `~/.android/ripcord-release.keystore` + `ripcord-signing.env`
      offline (outside any repo/submission bundle)
- [ ] Rotate the CoinGecko key if the original chat transcript is shared
- [ ] Record demo video per `docs/release/demo-script.md`
