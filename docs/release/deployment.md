# Backend deployment

## Current state (2026-12-15)

**Deployed: https://ripcord-api.onrender.com** — Render web service
`ripcord-api` (free plan, Singapore, Docker, health check `/health`),
created via the Render MCP from the public GitHub repo
`joelv-datapmi/ripcord` with env secrets set in Render. Public smoke tests
pass (see `docs/release/submission-report.md` §2). The originally prepared
artefact, locally verified before deployment:

- `apps/api/Dockerfile` (build context = repo root:
  `docker build -f apps/api/Dockerfile -t ripcord-api .`)
- Production start path smoke-tested locally without Docker (daemon
  unavailable here): `PORT=3109 pnpm --filter @ripcord/api start` →
  `/health` (`configured:analyst`), `/v1/tokens/:mint/risk` (live),
  `/v1/tokens/:mint/exit-quote` (Jupiter live), `/v1/wallets/:addr/portfolio`
  (live, Analyst fallback) all 200.

**Not yet deployed:** the token-icon change (`logoUrl`) and the Aegis
SIWS statement. Render deploys from git, so commit and push, then confirm
the deploy ran (auto-deploy did not fire on the first push). After the
deploy, the SIWS statement reads "Sign in to Aegis…". The mobile app
signs whatever statement the server's nonce response carries, so older
and newer app builds both keep working across the deploy.

## Deploy (once hosting credentials exist)

Any Node-24 container host works (Fly.io / Railway / Render / a VPS with
Docker). Steps:

1. Build/push the image: `docker build -f apps/api/Dockerfile -t ripcord-api .`
2. Set runtime env secrets (never bake into the image; `.dockerignore`
   excludes `.env`): `COINGECKO_API_KEY`, `COINGECKO_PLAN=analyst`,
   optional `JUPITER_API_KEY`, `SOLANA_RPC_URL`, `SIWS_DOMAIN`, and let the
   host inject `PORT` (API defaults to 3000).
3. Run: `docker run --rm -p 3000:3000 --env-file .env ripcord-api`
   (or the platform's equivalent; CMD is
   `pnpm --filter @ripcord/api start`).
4. Smoke test the public URL:
   `curl https://<your-api>/health` (expect `configured:analyst` when the
   key is set), then token-risk, exit-quote and portfolio endpoints.
5. Point the app at it and rebuild the release APK (the URL is inlined at
   bundle time):
   ```bash
   EXPO_PUBLIC_API_URL=https://<your-api> ./gradlew :app:assembleRelease
   ```
   (run from `apps/mobile/android`; env var must be visible to Metro during
   bundling). Re-scan the APK for embedded secrets (see
   `docs/release/signing.md`).

## Local development equivalent

```bash
pnpm dev:api    # http://localhost:3000; emulator reaches it via http://10.0.2.2:3000
```

The API auto-loads `apps/api/.env` then repo-root `.env` (both git-ignored);
real process env wins.
