# BayGram

BayGram is an Instagram-style social PWA with profiles, posts, follows, messages, stories, notifications, real-time calls, and push notifications.

## Stack

- Next.js 16, React 19, TypeScript, Tailwind CSS
- Express 4 and Apollo Server 4
- Supabase Auth
- PostgreSQL with Prisma 6
- Redis, BullMQ, Socket.IO
- Cloudinary for media
- Docker Compose and nginx

## Prerequisites

- Node.js 22
- Docker Desktop
- A Supabase project
- A Cloudinary account for media uploads

## Environment

Copy the examples and replace placeholders:

```bash
cp .env.example .env
cp server/.env.example server/.env
cp client/.env.example client/.env.local
```

The root `.env` supplies the `NEXT_PUBLIC_*` build arguments, `CLIENT_ORIGIN`, and the required shared `TURN_SECRET` to Docker Compose. The same TURN secret is passed to the API and coturn; use a unique high-entropy value. Keep the Supabase URL and publishable key populated before building the web image; set `CLIENT_ORIGIN` to the URL users visit. For local Compose, the example uses `http://localhost:8080`. Use the Supabase Session pooler URI for `DATABASE_URL`, with `?sslmode=require`. Use only the Supabase publishable key in browser and server configuration. Never use a secret or service-role key in `NEXT_PUBLIC_*`.

Redis is only published to `127.0.0.1` for local host-side tools; application containers use the private Compose network. Production deployments should terminate TLS at a trusted reverse proxy.

Required server values are defined in `server/src/config/env.ts`. The client values are listed in `client/.env.example`.

## Run locally

Start Redis:

```bash
docker compose up -d redis
```

Start the API and frontend in separate terminals:

```bash
cd server
npm install
npx prisma generate
npm run dev
```

```bash
cd client
npm install
npm run dev
```

- Frontend: http://localhost:3000
- GraphQL: http://localhost:4000/graphql
- Health: http://localhost:4000/health

## Run the worker

In a third terminal:

```bash
cd server
npm run worker
```

## Docker full stack

```bash
docker compose build
docker compose up -d
docker compose ps
```

- PWA through nginx: http://localhost:8080
- GraphQL API through nginx: http://localhost:4000/graphql
- API health through nginx: http://localhost:4000/health

Apply Prisma migrations:

```bash
docker compose run --rm migrate
```

Redis data persists in the `redisdata` volume. Remove containers and that volume only when a full local reset is intentional:

```bash
docker compose down -v
```

## Validation

Server:

```bash
cd server
npm run typecheck
npm test
npm run smoke -- all
```

Client:

```bash
cd client
npm run typecheck
npm run lint
npm run build
npm run e2e
```

Smoke tests require `server/test-users.json` to contain real Supabase test users and the API to be running. This file is intentionally ignored by Git and must never contain production credentials.

## Project layout

- `client/`: Next.js PWA
- `server/`: Express/Apollo API, Prisma, Redis, workers, and Socket.IO
- `nginx/`: reverse proxy routing
- `docs/ARCHITECTURE.md`: runtime and scaling overview
- `PRD.md`: product requirements and feature status
