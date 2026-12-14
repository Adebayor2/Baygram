FROM node:22-slim AS build

WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

# Prisma config requires a syntactically valid URL during client generation.
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build

COPY package*.json ./
COPY prisma ./prisma
COPY prisma.config.ts tsconfig.json ./
RUN npm ci
RUN npx prisma generate

COPY src ./src
RUN npm run build

FROM build AS runtime

ENV NODE_ENV=production
RUN npm prune --omit=dev --no-audit --no-fund

USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "dist/server.js"]
