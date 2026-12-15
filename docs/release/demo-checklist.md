# Demo recording checklist

Goal: a truthful 2–3 minute walkthrough. Everything labelled demo must be
called demo on camera; never imply a mainnet transaction occurred.

## Before recording

- [ ] Backend running: `pnpm dev:api` (keys optional; CoinGecko Analyst key
      enables live portfolio fallback). Confirm `curl localhost:3000/health`
      shows the providers you expect.
- [ ] Emulator (or device) with the **release APK** installed
      (`apps/mobile/android/app/build/outputs/apk/release/app-release.apk`)
      **or** dev-client + Metro (`npx expo start --dev-client --port 8081`).
      Release APK needs no Metro.
- [ ] For the wallet segment: Fake Wallet installed on the emulator
      (`com.solana.mobilewalletadapter.fakewallet`). Note: the app must reach
      the backend for SIWS — on the emulator that is `http://10.0.2.2:3000`,
      so the backend must be running on the host.
- [ ] Fresh state: `adb shell pm clear com.ripcord.app` for a clean onboarding.
- [ ] Do **not** sign or broadcast any mainnet transaction during recording.
      Emergency Exit in demo mode is simulated and labelled as such.

The app is now named **Aegis** and opens with a short animated splash.
Say "Aegis" on camera. The package id is still `com.ripcord.app`, so the
commands above are unchanged.

## Shot list (in order)

1. **Onboarding** — three steps; point at "Illustrative example — not a
   quote" and the model-vs-market visual ($50,000 → $39,240).
2. **Overview (demo)** — DEMO banner, $24,850 market vs $22,410 exit estimate,
   risk posture counts.
3. **Portfolio** — search/sort demo positions; tap BONK.
4. **Token intelligence (BONK)** — elevated risk evidence, exit meter,
   holder concentration (demo sample label).
5. **Exit Reality** — three-values cards; tap "Get live exit quote" and show
   the sheet is labelled **demo model, not signable**, with expiry countdown.
6. **Emergency Exit (demo)** — amount selector, quote summary, slippage sheet,
   hold-to-approve → simulated confirmation labelled DEMO. Say explicitly:
   "approval is simulated; no transaction is signed."
7. **Liquidity Pulse + Whale Watch + Intelligence** — depth chart (demo),
   observed-vs-inference labelling, severity filters.
8. **Wallet** — Connect → Fake Wallet authorize → address display →
   "Sign in with Solana" → authorize in Fake Wallet → Session shows
   **SIWS verified**, Mode switches to Live. (If this segment misbehaves,
   fall back to Wallet tools → Sign In, and say the server-verified SIWS
   segment needs the backend reachable.)
9. **Live honesty beat** — switch Demo mode off: Whale Watch / Liquidity show
   honest empty states ("not sampled yet"), never demo data as live.
10. **Close** — architecture one-liner (backend holds keys, wallet holds
    keys, estimates ≠ quotes) + limitations pointer
    (`docs/testing/hackathon-readiness.md`).

## Claims to avoid

- "Live" for anything demo (headers/banners already label it — read them).
- Any Seeker hardware claim (no Seeker device was used).
- Any suggestion that a mainnet transaction was signed/broadcast.
- Prices/market figures from memory — only what the app shows.
