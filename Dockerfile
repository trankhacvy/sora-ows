FROM node:20-slim

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Install OWS CLI for wallet management
RUN curl -fsSL https://docs.openwallet.sh/install.sh | bash || true

WORKDIR /app

# Copy workspace root files
COPY package.json package-lock.json turbo.json tsconfig.json ./

# Copy all package.json files for workspace resolution
COPY apps/api/package.json apps/api/package.json
COPY apps/api/tsconfig.json apps/api/tsconfig.json
COPY apps/worker/package.json apps/worker/package.json
COPY apps/worker/tsconfig.json apps/worker/tsconfig.json
COPY packages/ai/package.json packages/ai/package.json
COPY packages/auth/package.json packages/auth/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/risk/package.json packages/risk/package.json
COPY packages/solana/package.json packages/solana/package.json
COPY packages/typescript-config/package.json packages/typescript-config/package.json

# Install dependencies (including native OWS bindings for linux)
RUN npm ci --include=optional

# Copy all source code
COPY packages/typescript-config/ packages/typescript-config/
COPY packages/ai/ packages/ai/
COPY packages/auth/ packages/auth/
COPY packages/db/ packages/db/
COPY packages/risk/ packages/risk/
COPY packages/solana/ packages/solana/
COPY apps/api/ apps/api/
COPY apps/worker/ apps/worker/

# Build API and Worker (TypeScript → JavaScript)
RUN cd apps/api && npx tsc && cd ../.. \
    && cd apps/worker && npx tsc && cd ../.. \
    && cd packages/risk && npx tsc --outDir dist && cd ../..

# Default: start API server
EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]
