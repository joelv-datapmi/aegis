# Build context is the REPO ROOT (pnpm workspace):
#   docker build -f apps/api/Dockerfile -t ripcord-api .
#   docker run --rm -p 3000:3000 --env-file .env ripcord-api
# PORT is injected by most hosts; the API defaults to 3000.
FROM node:24-alpine
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@12.29.0 --activate
COPY . .
# Only the API + its workspace deps (contracts/risk-engine/solana); skips the mobile app's Expo tree.
RUN pnpm install --frozen-lockfile --filter @ripcord/api...
EXPOSE 3000
CMD ["pnpm", "--filter", "@ripcord/api", "start"]
