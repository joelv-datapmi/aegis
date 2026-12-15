# Development

## Setup

```bash
pnpm install
cp .env.example .env   # backend keys only; leave empty for keyless demo/live-lite mode
pnpm dev:api           # http://localhost:3000 (emulator: http://10.0.2.2:3000)
pnpm dev:mobile        # expo start --dev-client
```

Mobile env: set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` (public value, no
secrets). Default in code is `http://10.0.2.2:3000`.

## Run on the emulator

1. Build: `cd apps/mobile/android && ./gradlew :app:assembleDebug -x lint -PreactNativeArchitectures=x86_64`
   (see `docs/testing/README.md` for the `.cxx` cache gotcha).
2. Boot the `ripcord` AVD, install the APK, launch `com.ripcord.app`.
3. Start Metro (`npx expo start --dev-client --port 8081` in `apps/mobile`)
   and select the discovered server in the dev-client launcher.

## Naming

The product is **Aegis**. Use that name in anything a user sees (UI copy,
SIWS statement, store listing). Keep the technical identifiers unchanged:
`com.ripcord.app`, `ripcord://`, `ripcord.app`, `@ripcord/*`, the
`ripcord-mobile` workspace name, and the `RIPCORD_*` signing env vars.
See `docs/release/signing.md` for why.

## Conventions

- Token amounts/fees/USD math: bigint/decimal-string only
  (`packages/risk-engine`). Floats are display-only in mobile/API totals.
- New API fields go through `packages/contracts` zod schemas first.
- Demo fixtures (`demo-data.ts`, `apps/api/src/demo.ts`) must stay labelled
  demo and numerically identical to the OpenDesign sample.
- Text styles come from `text` and `fonts` in `@ripcord/ui`; do not set
  `fontWeight` on custom fonts (Android ignores it). Money and amounts use
  the `value*` styles and the formatters in
  `apps/mobile/src/components/ripcord/format.ts`.
- Brand assets are generated: edit `branding/source/build.py`, not the
  exported SVG/PNG files.
- Screens live in `apps/mobile/src/features/ripcord/`; routes in
  `apps/mobile/src/app/` are thin re-exports. The root route (`/`) is
  `src/app/index.tsx`, which redirects to `/onboarding` or `/overview`.
