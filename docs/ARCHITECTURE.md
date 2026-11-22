# Architecture

## Overview

```
 Browser (React 19 / Next.js App Router)
   │  HTTP (pages, JSON API)            │  WebSocket (Socket.IO)
   ▼                                    ▼
 ┌──────────────────────── server.ts (one Node process) ────────────────────────┐
 │  Next.js request handler            Socket.IO server (src/server/realtime)    │
 │   ├─ (marketing) SSR/ISR pages        ├─ token auth middleware                │
 │   ├─ (app) private pages              ├─ rooms: user:<id>, couple:<id>,       │
 │   └─ /api route handlers ──┐          │        session:<id>                   │
 │                            ▼          ▼                                       │
 │              src/server/services  (business logic, game-agnostic)             │
 │                 sessions · rewards · xp · achievements · challenges · couples │
 │                 chat · media · stats · admin · account · auth                 │
 │                            │                                                  │
 │              src/games  (registered GAME MODULES — pure engines)              │
 │                            │                                                  │
 │              src/models (Mongoose) ─────────────► MongoDB Atlas               │
 └───────────────────────────────────────────────────────────────────────────────┘
```

**Layering rules**
1. *Route handlers* and *socket handlers* are thin. They authenticate, validate input with Zod, and call a service.
2. *Services* hold all business logic and never import React or Next.js internals.
3. *Game engines* are pure functions with no I/O. Both the server (authoritative) and the browser
   (optimistic prediction, guest previews) use them.
4. *Models* are the only place that knows the database shape.

## The game module system
- `src/games/core/types.ts` defines the `GameEngine` contract (metadata, schemas, levels, `createInitialState`,
  `applyAction`, `getStatus`, `computeResult`, `getPlayerView`, optional `resolveOptions`, `usesWallClock`).
- `src/games/registry.ts` maps slugs to engines. `src/games/client-registry.ts` maps slugs to lazy-loaded UIs.
- MongoDB `games` holds admin-editable metadata and publish state. `levels` holds admin-editable level configs,
  each validated with the engine's `configSchema`.
- **Discovery:** the library lists `games` that are `published && isActive` **and** have a registered module.
- See [ADDING_NEW_GAMES.md](ADDING_NEW_GAMES.md).

## Request flows

### Starting a game
`POST /api/sessions {gameSlug, levelNumber, mode, options}` → `startSession()`
1. Loads the game and level from MongoDB, then checks the mode is enabled, the level is unlocked, and a partner is present when needed.
2. Computes an `activeKey` (e.g. `coop:<couple>:<game>:<level>`). If an active session with that key exists, it is **resumed**.
3. Resolves options through the engine (photo access checks, custom questions), picks a seed, and builds the initial state.
4. Inserts the session. A unique sparse index on `activeKey` makes concurrent starts converge on one session.

### Playing a move
Socket `session:action` (or `POST /api/sessions/:id/actions`) → `applySessionAction()`
1. Authorizes the player and returns early for duplicate `actionId`s (idempotency).
2. Validates the action with the engine's Zod schema, then calls `engine.applyAction` (rule errors → 422).
3. Saves with `findOneAndUpdate({ _id, version })`. If someone else moved first, it reloads and re-applies (up to 4 retries).
4. On completion it computes the result on the **server** and runs `finalizeSession` (progress, XP ledger,
   streaks, achievements, activity, notifications, challenge settlement, weekly goal).
5. Broadcasts a per-player redacted view to every player's `user:<id>` room.

### Rewards are idempotent
- XP is written to `xpledgers` with a unique `refKey` (`session:<id>:<user>`, `ach:<key>:<user>`, …) **before**
  `$inc`-ing totals, so a retried completion can never double-grant.
- `playerprogress` uses `$addToSet` / `$max` / `$min`. Achievements have a unique `(userId, achievementId)` index.

## Authentication & authorization
- Auth.js v5 with JWT sessions (httpOnly cookies). Providers: credentials (bcrypt cost 12), Google, and Apple, with accounts linked by verified email.
- The JWT callback re-checks the user every 5 minutes, so disabled users are signed out and role changes apply.
- `src/proxy.ts` (formerly called middleware) only does an optimistic cookie check. Real checks happen in pages
  (`requirePageUser` / `requirePageAdmin`), API routes (`api()` wrapper) and socket middleware.
- Socket.IO authenticates with a 2-hour HS256 token from `/api/realtime/token`, refreshed on every reconnect.

## Security controls
| Threat | Control |
|---|---|
| NoSQL injection | Zod parses every input into primitives; ids validated by `oid()`; `strictQuery` |
| XSS | React escaping; no user HTML; JSON-LD escaped; media served with `Content-Security-Policy: default-src 'none'`, `nosniff` |
| CSRF | Auth.js CSRF for auth; API mutations require same-origin `Origin` + JSON/multipart content type |
| Brute force / abuse | Sliding-window rate limits per user/IP on auth, writes, actions, uploads, chat, sockets |
| Cheating | Server-authoritative engines; client scores are never accepted; secrets redacted from views |
| Privacy | Media access checked per request (owner or partner); couple-scoped queries everywhere; private pages `noindex` |
| Uploads | Magic-byte sniffing (JPEG/PNG/WebP), 3 MB cap, browser-side resize strips EXIF/location |
| Headers | `X-Frame-Options: DENY`, `nosniff`, HSTS, `Referrer-Policy`, `Permissions-Policy` |

## Rendering strategy
- Public pages (`/`, `/games`, `/games/[slug]`, SEO pages, blog) use static generation or ISR (5–60 min) and fall back to
  registry metadata if the database is unreachable at build time.
- Private pages are dynamic (`force-dynamic`) and wrapped by the `(app)` layout, which provides the realtime and
  communications contexts.
- Cache Components is disabled on purpose: almost every private route reads the session.

## Communication features
- **Chat:** persisted in `messages`, delivered via `couple:<id>` rooms, HTTP fallback, read receipts, typing indicators, reporting.
- **Calls:** WebRTC peer-to-peer. Socket.IO only relays invite/accept/decline/end and SDP/ICE. STUN by default, optional TURN.
- **Listen together:** the browser queries Radio Browser (open source, no key). The selected station and
  play/pause state are synced through `music:set` / `music:state` and kept in memory per couple.
