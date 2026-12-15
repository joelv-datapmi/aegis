# Ripcord Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Production-quality Expo Android Solana app + Hono backend implementing all 10 OpenDesign screens, a tested bigint risk engine, CoinGecko/Jupiter/Solana RPC providers, MWA + SIWS, and demo mode.

**Architecture:** pnpm monorepo. `apps/mobile` from official `solana-mobile create --template expo-kit-wallet` scaffold (Kit + MWA + Uniwind, preserved). `apps/api` Hono/Node. `packages/contracts` (zod schemas), `packages/risk-engine` (pure bigint constant-product model + classification), `packages/solana` (base58/SIWS message helpers), `packages/ui` (OpenDesign tokens). Providers only on backend; mobile uses `EXPO_PUBLIC_API_URL`. Demo fixtures are the exact OpenDesign numbers, always labelled.

**Tech Stack:** Expo SDK 58 (scaffold), React Native 0.88, @solana/kit, @wallet-ui/react-native-kit, TanStack Query, Hono, zod, vitest.

**Spec:** OpenDesign project `/home/netcom/open-design/.od/projects/12bb13c0-91ec-47b9-b739-31c69be70654` (10 screens, `assets/ripcord.css` tokens, `assets/ripcord.js` interactions).

## Global Constraints
- Never float math for token amounts/fees: bigint/decimal-string in risk engine.
- Estimates labelled model-based with timestamp/methodology/freshness; only Jupiter quote is signable; never auto-sign/submit.
- No secrets in mobile; `COINGECKO_API_KEY`/`JUPITER_API_KEY` backend-only.
- No fabricated live data: missing depth/price => null + partial-data state, never zero.
- Native RN components only, no WebView.

## Review Focus
- Zero/missing liquidity => `illiquid`, exit null, not 0.
- Amount > reserves / extreme position => impact capped reporting, no overflow/negative.
- Expired quote => review disabled until refresh.
- Provider 429/5xx => stale cached data flagged, demo never mixed into live.
- SIWS replay/expiry => nonce single-use, 5-min expiry, domain checked.

## Tasks
1. Root monorepo configs + packages/contracts + packages/risk-engine (+tests) + packages/solana + packages/ui.
2. apps/api Hono: health, demo, wallet portfolio/dashboard/alerts/activity, token risk/exit-quote, exit-transaction, tx status, auth nonce/verify; CoinGecko/Jupiter/SolanaRPC clients with cache/retry; SIWS ed25519 verify.
3. apps/mobile: scaffold preserved; tokens/components; onboarding, tabs (overview/portfolio/intelligence/wallet), token, exit-reality, emergency-exit, whale-watch, liquidity-pulse, settings; demo + live query states; MWA connect/SIWS/sign flow.
4. Verify: vitest, backend request tests, mobile typecheck, Android build + emulator + Fake Wallet, screenshots vs OpenDesign.
5. Docs + project skills + final report (verified only).
