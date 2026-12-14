# BayGram architecture

BayGram uses Next.js for the PWA, Apollo GraphQL and Socket.IO for application traffic, Supabase for authentication, PostgreSQL for durable data, Redis for cache/presence/rate limiting/queues, and Cloudinary for media.

## Runtime paths

- `web:3000`: Next.js standalone frontend.
- `api:4000`: Express, Apollo Server, and Socket.IO.
- `worker:...`: BullMQ background workers.
- `redis:6379`: Redis cache, adapters, presence, counters, and queues.
- `coturn:3478`: TURN/STUN relay for WebRTC.
- nginx listens on host ports `8080` and `4000`.

## Request routing

- `/` routes to the Next.js web service.
- `/graphql` routes to the API.
- `/socket.io/` routes to the API with WebSocket upgrade headers.
- `/health` routes to the API liveness endpoint.

## Scaling

The API and worker processes should remain stateless. Redis is the shared state boundary for Socket.IO adapters, presence, caching, rate limits, and BullMQ. PostgreSQL remains the source of truth. Multiple API instances can be placed behind nginx using the upstream's same-service DNS records or by listing instance addresses.
