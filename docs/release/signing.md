# Android release signing

> **Rebrand note (Aegis).** The product is now named Aegis. The signing
> identifiers below still use the old name on purpose: the env vars
> (`RIPCORD_*`), the keystore file, the alias `ripcord`, and the certificate
> subject `CN=Ripcord`. A Play-installed app can only be updated with the same
> key, so the keystore and certificate are unchanged. Do not rename them.

## Current state (verified 2026-12-15, submission sprint)

`apps/mobile/android/app/build.gradle` now has an env-based `release`
signing config: when `RIPCORD_KEYSTORE` is set it signs with that keystore
(env `RIPCORD_STORE_PASSWORD` / `RIPCORD_KEY_ALIAS` / `RIPCORD_KEY_PASSWORD`);
otherwise it falls back to the template debug config. A release keystore was
generated **outside the repo** (`~/.android/ripcord-release.keystore`, alias
`ripcord`, passwords only in `~/.android/ripcord-signing.env`, mode 600 —
PKCS12 uses one password for store+key, so both env vars hold the same
value) and the multi-ABI release APK was rebuilt with it.

Verified: `apksigner verify --print-certs app-release.apk` →
`CN=Ripcord, OU=Hackathon, O=Ripcord …` (not Android Debug). Verified: no
backend API key is embedded in the APK (byte scan of all entries against the
configured key: no match). Keystore and passwords must be backed up offline
by the project owner and never committed (`.gitignore` covers `*.keystore`,
`keystore.properties`, `ripcord-signing.env`).

## To produce a store-ready build

1. Generate a release keystore **outside** the repo (never commit it):
   ```bash
   keytool -genkeypair -v -storetype PKCS12 -keystore ripcord-release.keystore \
     -alias ripcord -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Add a `release` signing config that reads the keystore path/passwords from
   environment variables or a git-ignored `keystore.properties` — never hardcode
   passwords in `build.gradle`. Example shape:
   ```gradle
   signingConfigs {
       release {
           storeFile file(System.getenv("RIPCORD_KEYSTORE") ?: "debug.keystore")
           storePassword System.getenv("RIPCORD_STORE_PASSWORD") ?: ""
           keyAlias System.getenv("RIPCORD_KEY_ALIAS") ?: ""
           keyPassword System.getenv("RIPCORD_KEY_PASSWORD") ?: ""
       }
   }
   // ...
   buildTypes { release { signingConfig signingConfigs.release /* ...existing... */ } }
   ```
3. Build: `./gradlew :app:assembleRelease` (add
   `-PreactNativeArchitectures=arm64-v8a` only if you intentionally want a
   single-ABI artifact; the default builds all four ABIs).
4. Verify: `apksigner verify --print-certs <apk>` shows your release
   certificate, not Android Debug. Also confirm the app still launches and
   completes onboarding on a clean install (`adb install -r`, force-stop,
   launch — release builds embed the JS bundle, no Metro needed).
5. Back up the keystore + passwords offline. Losing them means losing the
   ability to ship updates under the same identity.

## Environment for release builds

- `EXPO_PUBLIC_API_URL=https://<your-backend>` must be set **before** Metro
  bundles the release JS (it is inlined at bundle time). The in-code default
  `http://10.0.2.2:3000` only works on an emulator against a local backend.
- Backend provider keys stay server-side only; they are never part of the
  Android build (verified by scan above).
