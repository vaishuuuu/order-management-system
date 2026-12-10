<<<<<<< HEAD
# Multi-Store Order Management System

Next.js + Express + PostgreSQL, all in TypeScript.
**Status:** Tasks 1, 2 and 3 complete, plus a production hardening pass (see the last section).

## Setup

Requires Node 20+ and Docker.

```bash
docker compose up -d                       # PostgreSQL on :5432

cd backend
cp .env.example .env
npm install
npm run migrate                            # creates tables, indexes, seeds the menu
npm run dev                                # API on http://localhost:4000

cd ../frontend                             # in a second terminal
cp .env.example .env.local
npm install
npm run dev                                # UI on http://localhost:3000
```

## Folder structure

```
backend/src
  config/       env parsing (validated with Zod, fails fast)
  db/           pg pool, schema.sql, migrate script
  middleware/   validate (Zod), errorHandler
  modules/
    orders/     schema (Zod) -> routes -> controller -> service -> repository
    items/      menu endpoint
frontend/src
  app/          pages: / (create), /orders (list), /orders/[id] (update status)
  hooks/        React Query hooks
  lib/          typed API client, constants
  components/   Nav, StatusBadge
```

Layering: **routes** validate input, **controllers** handle HTTP, **services** hold business rules, **repositories** hold SQL. Each layer only talks to the one below it.

## API

| Method | Path | Description |
|---|---|---|
| POST | `/orders` | Create an order |
| GET | `/orders?store_id=&page=&limit=` | List orders, newest first. `store_id` optional. `page` default 1, `limit` default 20, max 100 |
| GET | `/orders/:id` | Get one order |
| PATCH | `/orders/:id/status` | Move an order to its next status |
| GET | `/items` | Menu (id, name, price) |
| GET | `/health` | Health check |

**POST /orders**
```json
{ "store_id": "store-1", "items": [{ "item_id": "vada-pav", "qty": 2 }] }
```
Returns `201` with the order. `total_amount` is calculated by the server.

**PATCH /orders/:id/status**
```json
{ "status": "PREPARING" }
```

**GET /orders** returns
```json
{ "data": [ /* orders */ ], "pagination": { "page": 1, "limit": 20, "total": 42, "total_pages": 3 } }
```

**Errors** always look like `{ "error": "message", "details": ... }`:
`400` validation failed or unknown item, `404` order not found, `409` invalid status transition.

## Design decisions and assumptions

- **Prices come from the database.** The schema has no price field on items, so there is an `items` table. The server computes `total_amount`; a client can never send its own total. Totals are summed in paise (integers) to avoid floating point errors.
- **`order_items` table instead of a JSON column.** Task 3's "top 5 selling items" becomes a simple `GROUP BY item_id`, and `item_id` is a real foreign key.
- **Indexes.** `(store_id, created_at DESC)` serves the filtered, newest-first list in one index scan, and its leading column also covers plain `store_id` lookups. `created_at` has its own index for the unfiltered list and for the 30-day archival query in Task 3.
- **No N+1 queries.** The list endpoint paginates orders in a subquery, then joins items for just that page and aggregates with `json_agg`. That is one query for data plus one for the count, regardless of page size.
- **Status flow is `PLACED -> PREPARING -> COMPLETED`, forward only.** Anything else returns 409. The update uses compare-and-set (`WHERE status = <what we read>`), so two simultaneous requests cannot both apply.
- **Offset pagination.** Simple and gives page numbers in the UI. For very large tables, keyset pagination on `(created_at, id)` would scale better. That is a known trade-off, not an oversight.
- **Stores are a fixed list** (`store-1..3`) in the frontend. `store_id` is a plain string in the API, so adding a stores table later would not change the contract.
- **Added `GET /orders/:id` and `GET /items`**, which the assignment didn't list, because the status page and the order form need them.
- **React Query** owns all server state: cached per store and page, previous page kept visible while the next loads, and the list is invalidated after any mutation.

## Task 2: Real-time updates (Socket.IO)

Socket.IO shares the HTTP server and port with Express (`backend/src/realtime/`).

**Events (server to client)**

| Event | When | Payload |
|---|---|---|
| `order:created` | After a new order is saved | the full order |
| `order:updated` | After a status change is saved | the full order |

**Client to server**

| Event | Payload | Effect |
|---|---|---|
| `subscribe` | `{}` or `{ "store_id": "store-1" }` | Join the all-stores room, or one store's room. Replaces any earlier subscription. Validated with Zod |
| `unsubscribe` | none | Leave the order rooms |

**Design decisions**
- **Store-based filtering uses rooms.** Each store has a room (`store:<id>`) and there is an "all" room. The server emits to `store:<id>` and the all room, so a client only receives what it asked for, and the server does no per-client filtering.
- **Events fire after the database write succeeds**, from the service layer through one function (`publishOrderEvent`). Nothing else touches sockets, and a failed write never produces an event.
- **Events carry the full order**, so the client updates its React Query cache directly and needs no refetch.
- **Reconnect handling.** Socket.IO retries with a growing delay (1s up to 10s). Rooms are lost when a connection drops, so the client subscribes again on every connect. After a reconnect it refetches the order queries, because events sent while offline are not replayed. The orders page shows live / reconnecting status.
- **Duplicates are ignored.** The tab that creates an order also receives the event; the cache update skips orders it already has.

**Scaling beyond one server.** Rooms live in one process's memory. With several backend instances, add the `@socket.io/redis-adapter` package so an emit on one instance reaches clients connected to the others, (the client uses WebSocket-only transport, so sticky sessions are not needed). Set `REDIS_URL` to turn the adapter on. The `publishOrderEvent` call site would not change.

**Deployment note.** Host the backend somewhere that keeps long-lived connections (Render, Railway, AWS). Vercel's serverless functions do not support WebSocket servers, so deploy only the Next.js frontend there.

**Try it.** Open `/orders` in two browser windows, place an order in one and change a status in the other. Both lists update with no refresh. To test reconnect, stop the backend (the indicator turns red), then start it again.

## Task 3: Archival and analytics

Run `npm run migrate` once more (it only adds the new tables and views) and optionally `npm run seed` to add 200 demo orders spread over 60 days, about half older than 30 days.

### API

| Method | Path | Description |
|---|---|---|
| POST | `/archive-old-orders` | Move orders older than 30 days into `orders_archive`. Returns `{ "archived_orders": 97, "older_than": "<ISO date>" }` |
| GET | `/analytics/orders-per-day?from=&to=&store_id=` | Order count per day. Defaults to the last 30 days |
| GET | `/analytics/revenue-per-store?from=&to=` | Total revenue and order count per store, highest first |
| GET | `/analytics/top-items?from=&to=&limit=` | Best sellers by quantity. `limit` defaults to 5 (max 50) |

`from` is inclusive and `to` is exclusive; both are ISO dates such as `2026-11-01`. Days with zero orders are not returned. Days are in UTC.

### Archival design
- **Atomic.** One SQL statement copies the orders and their items into the archive tables and deletes the originals. It either fully happens or not at all, so an order is never lost or duplicated.
- **Safe with live traffic.** The batch is locked with `FOR UPDATE SKIP LOCKED`: a status update on an old order waits for the move to finish rather than being lost, and two archive runs never grab the same rows.
- **Batched.** The service moves 1,000 orders at a time in a loop, so each transaction and its locks stay short even with millions of old rows.
- **Idempotent.** Running the endpoint twice is harmless; the second run finds nothing to move.
- **Archive tables have no foreign keys.** They are historical records and should never block or cascade from anything.
- The `created_at` indexes make "older than 30 days" an index range scan, not a full table scan.

### Analytics design
- **Aggregation happens in PostgreSQL** (`GROUP BY`, `SUM`, `COUNT`). The API returns only the small result and never loads rows into Node.
- **Archiving does not change the numbers.** Queries read the views `all_orders` and `all_order_items`, which are `UNION ALL` of the live and archive tables (`UNION ALL`, not `UNION`, because there are no duplicates and it skips a sort).
- **Indexes used:** `(store_id, created_at)` and `created_at` on both order tables for date ranges and per-store filters, and `item_id` for top items.
- **Assumption:** revenue and counts include orders in every status.
- **Scaling note:** if the tables grow very large, the next step would be a pre-aggregated daily summary table (or materialized view) refreshed on a schedule, instead of aggregating raw rows on every request.

## Production readiness

### What is included
- **Security headers** (`helmet`), a strict **CORS allow-list**, a 100 kb **body limit**, and **rate limiting** (300 requests/min per IP by default, 5 per 15 minutes on the archive job).
- **Archive endpoint is protected** by a bearer token (`ARCHIVE_TOKEN`), required when `NODE_ENV=production`. It is meant for a scheduled job, not browsers.
- **Validated configuration.** Every environment variable is checked at startup; a bad config stops the app immediately with a clear message.
- **Structured logging** (`pino`): JSON in production, readable in development, one line per request with a request id (also returned as the `x-request-id` header). Auth headers are redacted. Unexpected errors return only a request id to the client.
- **Health checks:** `GET /health` (process is up) and `GET /ready` (database reachable, returns 503 otherwise).
- **Graceful shutdown** on SIGTERM/SIGINT: disconnects sockets, stops accepting requests, closes the database pool, with a 10 s safety timeout. Unhandled promise rejections are logged and trigger a clean shutdown.
- **Database safety:** connection pool limits, connection and statement timeouts (15 s), an error handler for idle connections, and optional SSL for managed databases.
- **Horizontal scaling:** set `REDIS_URL` and Socket.IO events reach clients on every backend instance.
- **Tests** (`npm test` in `backend`): the order service rules (price calculation, status flow, lost-race handling, unknown items) and request validation. They need no database.
- **Docker:** multi-stage images, non-root user, health check, and a compose file that starts PostgreSQL, Redis, the API and the frontend.
- **CI** (GitHub Actions): type-check, tests and build for both apps on every push.
- **Frontend:** error boundary page, security headers, no `X-Powered-By`.

### Configuration (backend)

| Variable | Default | Notes |
|---|---|---|
| `DATABASE_URL` | none | Required |
| `PORT` | 4000 | |
| `NODE_ENV` | development | `production` makes `ARCHIVE_TOKEN` mandatory |
| `CORS_ORIGIN` | http://localhost:3000 | Comma-separated list of allowed origins |
| `ARCHIVE_TOKEN` | none | 16+ characters. Required in production |
| `DATABASE_SSL` | false | `true` for Neon, Render, Supabase, RDS |
| `TRUST_PROXY` | 0 | Set to `1` behind one reverse proxy (Render, Railway), or the rate limiter sees one IP for everyone |
| `RATE_LIMIT_PER_MIN` | 300 | Per IP |
| `REDIS_URL` | none | Needed only with several backend instances |
| `LOG_LEVEL` | info | |
| `DB_POOL_MAX` | 10 | |

The frontend needs `NEXT_PUBLIC_API_URL`. It is baked into the browser bundle at build time, so changing it means rebuilding.

### Run everything with Docker
```bash
cp .env.example .env        # set POSTGRES_PASSWORD and ARCHIVE_TOKEN
docker compose up --build   # UI on :3000, API on :4000
```

### Scheduling the archive
Run it nightly from any scheduler (Render cron job, GitHub Actions `schedule`, or system cron):
```bash
curl -X POST -H "Authorization: Bearer $ARCHIVE_TOKEN" https://your-api.example.com/archive-old-orders
```
In local development with no `ARCHIVE_TOKEN` set, the endpoint is open.

### Deploying
- **Frontend:** Vercel, with `NEXT_PUBLIC_API_URL` set to the API's public URL.
- **Backend:** a host that keeps long-lived connections (Render, Railway, Fly.io, AWS). Set the variables above, use `/ready` as the health check, run `npm run build` then `npm start`, and set `TRUST_PROXY=1`.
- **Database:** managed PostgreSQL (Neon, Supabase, RDS) with `DATABASE_SSL=true`.
- The Docker image runs the schema file on start. It is idempotent, so restarts are safe.

### Not included (known gaps)
- **User authentication and roles.** The API is open apart from the archive endpoint. A real deployment needs login (for example JWT or sessions) and per-store permissions.
- **A migration tool.** The schema is one idempotent SQL file. Past a first release, use versioned migrations (node-pg-migrate, Flyway, Prisma Migrate).
- **Metrics and tracing** (Prometheus, OpenTelemetry) and error tracking (Sentry).
- **Integration and end-to-end tests** against a real database and browser.
- **Lint and formatting rules** (ESLint, Prettier).
=======
# order-management-system
>>>>>>> 3704098908491b0214908a7693f16228a93fca05
