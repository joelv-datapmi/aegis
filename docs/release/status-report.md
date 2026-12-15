# Aegis — status report

Date: 2026-12-15 (evening). Every "verified" item below was re-run in this
workspace today, after the rebrand and the token-icon change.

## Summary

- **The submitted MVP works and is deployed.** The backend runs on Render,
  and the signed release APK points at it. All core flows were verified on
  the emulator with Fake Wallet.
- **The product is now Aegis** (was Ripcord). The rebrand, the new brand
  system, a UI refresh and live token icons are done in the working tree,
  and tests and typechecks pass.
- **None of that new work is committed or deployed yet.** `main` is level
  with `origin/main` at `c8006b5`. 44 tracked files are modified, and
  `branding/` plus three new mobile components are untracked.
- **The newest release APK is one step behind the code.** It has the Aegis
  name, fonts and splash, but was built before the token-icon change.
- **Main open risks:** no real-wallet or device test, no QA evidence for the
  refreshed UI, stale screenshots, and the signing key has no offline
  backup yet.

## Where each part stands

| Area | State | Evidence |
|---|---|---|
| Risk engine | Done | 13 tests pass |
| Backend API | Done; token icons added locally | 21 tests pass; typecheck clean |
| Backend deployment | Live, but on the old commit | `/health` 200, `configured:analyst`; exit-quote 200 (checked today) |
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
