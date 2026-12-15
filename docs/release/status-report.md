# Aegis — status report

Date: 2026-12-15 (evening). Every "verified" item below was re-run in this
workspace today, after the rebrand and the token-icon change.

## Update: submission prep (2026-12-15, late evening)

Checked against the Superteam "Seeker Mobile Apps with Coingecko Data"
requirements.

Done in this pass:

- **CoinGecko attribution** ("Data provided by CoinGecko", linked) on
  overview, portfolio, token, exit reality and emergency exit.
- **Wallet-flow bug fixed.** On the Android 17 emulator, SIWS failed with
  "Cannot reach Aegis API": Android blocks an app's network while the
  wallet is in front, and the verify call fired before Aegis returned to
  the foreground (`resolv: network access blocked` in logcat). The API
  client now waits for the foreground and retries once. **Verified:**
  Fake Wallet connect + SIWS → "SIWS verified" on the release APK against
  the deployed backend.
- **Cold-start hardening:** 45 s + 30 s attempts, an API warm-up ping at
  launch, and a GitHub Actions workflow that pings `/health` every 10 min.
- **Seeker:** the Wallet screen shows the `.skr` domain and Seeker Genesis
  Token status (verified rendering on the emulator).
- **README:** download section, "How Coingecko API is used", "How Solana
  Mobile is used", four current screenshots (`docs/screenshots/`).
- **Release APK v1.1.0** (versionCode 2), SHA-256
  `7e2d7fbdf0fdb40bc1fd3a88883f36bebb86a6a503ca4d81204c12012343fb91`,
  146,488,674 bytes, signed `CN=Ripcord` (same key), key scan clean,
  installs over v1.0.0. Published as a GitHub release.

Resolved in this pass (2026-12-15, 23:35 IST):

- **Render deploy triggered manually** (`dep-dcgnkcc9v7es73a4o3r0`,
  commit `7340e13`, status live). Live `POST /v1/auth/nonce` now returns
  the **Aegis** statement, and live portfolio responses carry `logoUrl` on
  every position (verified: 50/50 logos on two real mainnet wallets).

Still open:

1. **Demo video** (≤ 3 min, public link) not recorded. README now has a
   marked slot (`## Screenshots & demo`) to paste the link into.
2. Real device / real wallet never tested.

## Where each part stands

| Area | State | Evidence |
|---|---|---|
| Risk engine | Done | 13 tests pass |
| Backend API | Done; token icons added locally | 21 tests pass; typecheck clean |
| Backend deployment | Live on `7340e13`; Aegis statement + `logoUrl` confirmed | `/health` 200, `configured:analyst`; nonce + portfolio checks today |
| Mobile app | Done; refreshed UI and Aegis brand locally | Typecheck clean |
| Release APK | Built with Aegis, missing token icons | See "Release APK" below |
| Wallet / SIWS | Verified with Fake Wallet on an emulator only | `p3-verified.png`, `final-deployed-siws.png` (old UI) |
| Emergency Exit | Quote and swap build verified; never signed or broadcast | `docs/testing/hackathon-readiness.md` §5 |
| Brand system | Done | `branding/brand-guidelines.md` v1.1 |
| Screenshots | Out of date (old name and styling) | `docs/testing/screenshots/` |
| Demo video | Not recorded | Script ready: `docs/release/demo-script.md` |
| Docs | Updated today | This report |

## Done since the last commit (`c8006b5`)

1. **Rebrand to Aegis.** All user-facing text: app name, Android label,
   SIWS statement, API messages, docs. Technical identifiers were kept on
   purpose (`com.ripcord.app`, `ripcord://`, `ripcord.app`, `@ripcord/*`,
   signing key `CN=Ripcord`), because changing the package id or key would
   break updates to installed builds.
2. **Brand system** in `branding/`: the "Gap" symbol, master SVGs from a
   generator script, adaptive and themed Android icons, Play Store icon,
   previews, guidelines. New app icons are in `apps/mobile/assets/images/`.
3. **UI refresh.** OpenDesign typefaces (Geist, Inter, Geist Mono), a full
   text ramp in `@ripcord/ui`, a rebuilt component kit (`ui.tsx`), shared
   number formatting (`format.ts`), a ~0.9 s animated splash that respects
   Reduce Motion, tab bar fixes for the system navigation inset, and new
   navigation motion. All ten screens were reworked.
4. **Token icons.** The API adds `logoUrl` to live positions from
   CoinGecko onchain data (GeckoTerminal when keyless), cached 24 h. The app
   shows the icon or falls back to a ticker badge. Three new API tests.
5. **Docs** brought up to date (this pass): README, design, testing,
   architecture, API, security, development, mobile README, release notes.
   Older reports are marked as historical snapshots.

## Verified today

- `npx vitest run packages/risk-engine apps/api`: **34 passed** (13 risk
  engine + 21 API).
- `tsc --noEmit` exit 0: `apps/api`, `packages/{risk-engine,contracts,solana,ui,config}`,
  `apps/mobile`.
- Deployed API `https://ripcord-api.onrender.com`: `/health` 200
  (`coingecko: configured:analyst`, `jupiter: keyless`, public mainnet
  RPC); `exit-quote` for 1 SOL: 200.

### Release APK

`apps/mobile/android/app/build/outputs/apk/release/app-release.apk`, built
2026-12-15 20:39:

- Size 146,465,742 bytes; SHA-256
  `f79d898a3f6e3f0f4bdaa1360a89052c0d4a3b7704f1ab37ef2fb2654bf3aa22`.
- Signed `CN=Ripcord, OU=Hackathon, O=Ripcord` (cert SHA-256
  `89b797ba…198b504d`), the same key as the submitted APK.
- Bundle contains the Render URL, not the emulator default. It contains
  "Aegis", the animated splash and the Geist fonts, and no "Ripcord" text.
- Bundle does **not** contain `logoUrl`: it predates the token-icon change.
- `versionCode` is still 1 and `versionName` 1.0.0, the same as the
  submitted APK.

The submitted (pre-Aegis) APK is kept at `apk/release-pre-aegis/`
(SHA-256 `473d16d0…`).

## Not verified

- **Refreshed UI on a device or emulator.** No screenshots or QA notes
  exist for it. The 320 dp, long-name and back-navigation checks were last
  done on the old UI.
- **Token icons end to end.** Unit-tested only; not deployed and not in
  any APK.
- **Real wallet.** Only Fake Wallet on an emulator was used. No mainnet
  transaction was signed or broadcast. No Seeker device was used or is
  claimed.
- Live model exit estimates remain `null` by design: CoinGecko pools lack
  raw reserves, and top pools are often concentrated-liquidity.

## Risks and loose ends

1. **Uncommitted work.** About 2,000 changed lines and the whole brand
   system exist only in this working tree. Commit soon. Add
   `__pycache__/` to `.gitignore` first: `branding/source/__pycache__/` is
   untracked.
2. **Deploy lag.** Render deploys from git. Until a push and deploy, the
   live API has no `logoUrl` and still says "Sign in to Ripcord". This does
   not break sign-in: the app signs whatever statement the server issues.
3. **Signing key backup.** `~/.android/ripcord-release.keystore` and
   `ripcord-signing.env` exist only on this machine. Losing them loses the
   ability to update the app.
4. **Version code.** A store or sideload update over the submitted build
   needs `versionCode` above 1.
5. **Stray files.** The repo root has a tracked `android/` folder and
   `app.json` (package `com.jo_l_lenon.ripcord`) from an early prebuild.
   They are unused; the build uses `apps/mobile/android`. Someone edited
   the root `strings.xml` to "Aegis" in this pass. Decide whether to delete
   them.
6. **Free hosting and open CORS.** Render free tier sleeps when idle (slow
   first request). CORS is `*`. In-memory nonce, session and rate-limit
   stores are single-instance.
7. **CoinGecko key exposure.** The key was pasted into a chat once. Rotate
   it if that transcript is shared.
8. **Trademark.** "Aegis" and the mark have not been cleared. Run a search
   before public launch.

## Next steps, in order

1. Add `__pycache__/` to `.gitignore`, then commit the rebrand, UI
   refresh, token icons and docs.
2. Push, confirm the Render deploy ran, and check `/health` plus a live
   portfolio returns `logoUrl`.
3. Raise `versionCode`, rebuild the release APK, re-scan it for secrets,
   and record its checksum.
4. Run the emulator QA pass on the refreshed UI and retake every
   screenshot.
5. Back up the keystore and signing env offline.
6. Record the demo video (`docs/release/demo-script.md`).
7. If a real Android wallet or device becomes available: one SIWS and
   quote-review run, with explicit approval before any signing.
