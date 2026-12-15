# Aegis — mobile app

The Aegis Android app: Expo / React Native, built on the official
`solana-mobile create --template expo-kit-wallet` scaffold. It shows paper
market value, a model exit estimate and a live Jupiter quote side by side,
and signs only in the user's wallet. See the root `README.md` for the
product overview.

Package id `com.ripcord.app` and scheme `ripcord://` keep the old product
name on purpose (see `docs/development/README.md`, "Naming").

## Stack

- [Expo](https://expo.dev) dev client + Expo Router (not Expo Go: the app
  uses native modules).
- [@solana/kit](https://www.solanakit.com/) and
  [@wallet-ui/react-native-kit](https://wallet-ui.dev/) for Mobile Wallet
  Adapter and Sign-In-with-Solana.
- TanStack Query for API data.
- Geist, Inter and Geist Mono via `@expo-google-fonts/*`.
- Tokens and text styles from `@ripcord/ui`; API schemas from
  `@ripcord/contracts`.

## Layout

| Path | What |
|---|---|
| `src/app/` | Expo Router routes. Thin re-exports; `_layout.tsx` loads fonts, plays the animated splash, and switches between the onboarding and main stacks. |
| `src/features/ripcord/` | Aegis screens, demo data, API client (`api.ts`), app state (`store.tsx`). |
| `src/components/ripcord/` | UI kit (`ui.tsx`), brand mark, animated splash, number formatting. |
| `src/features/{wallet,cluster,settings,tools,...}` | Scaffold features: wallet connection, cluster selection, QA wallet actions. |
| `assets/images/` | App icons and splash symbol, copied from `branding/icons/`. |

## Run

From the repo root:

```bash
pnpm install
pnpm dev:api            # backend on :3000 (emulator: http://10.0.2.2:3000)
```

Then from `apps/mobile`:

```bash
npx expo prebuild -p android          # only if apps/mobile/android is missing
cd android && ./gradlew :app:assembleDebug -x lint -PreactNativeArchitectures=x86_64
adb install -r app/build/outputs/apk/debug/app-debug.apk
cd .. && npx expo start --dev-client --port 8081
```

Set `EXPO_PUBLIC_API_URL` (public value only, never a secret) to point at
another backend. It is inlined at bundle time; the default is
`http://10.0.2.2:3000`. Release builds: `docs/release/signing.md`.

## Wallet and network notes

- Devnet and Testnet have default RPC URLs. Localhost and Mainnet are
  disabled until you add an RPC URL in Settings > Cluster.
- The `.skr` domain and Seeker Genesis Token lookups always read from
  mainnet through the public `https://api.mainnet-beta.solana.com` RPC.
- Every wallet action (connect, sign-in, sign, send) is approved in the
  selected mobile wallet. Aegis never signs on the user's behalf.
- The Tools screen keeps the scaffold's QA actions: sign a message, sign a
  memo transaction, sign a SIWS payload, sign and send a memo.

## Checks

```bash
npx tsc --noEmit
```
