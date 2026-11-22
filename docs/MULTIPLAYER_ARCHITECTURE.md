# Multiplayer architecture

## Transport
- **Socket.IO** runs in the same process as Next.js (`server.ts`) or standalone (`npm run realtime`).
- Clients authenticate with a short-lived JWT (`GET /api/realtime/token`, HS256, `aud=twogether-socket`, 2h),
  fetched again on every reconnect through Socket.IO's `auth` callback.
- `connectionStateRecovery` (2 minutes) replays missed packets after brief network drops.
- Rooms:
  - `user:<userId>`: every socket of that user (multiple tabs/devices)
  - `couple:<coupleId>`: presence, chat, activity, challenges, music. **Private**: joined only after server-side membership checks.
  - `session:<sessionId>`: who is looking at a game, plus ephemeral cursors. Joining requires being a player in the session.

## Events
| event | direction | purpose |
|---|---|---|
| `presence:sync` (ack) / `presence:update` / `presence:activity` | ⇄ | partner online state and "playing X" |
| `session:join` (ack → dto) / `session:leave` | → | subscribe to a game; resync after reconnects |
| `session:action` (ack → dto) | → | apply a move (same service as HTTP) |
| `session:update` | ← | new per-player redacted state after any move |
| `session:presence` / `session:cursor` | ⇄ | partner on this screen; volatile drag hints |
| `challenge:progress` / `challenge:updated` | ← | live duel progress |
| `chat:send` (ack) / `chat:message` / `chat:typing` / `chat:read` | ⇄ | couple chat |
| `call:invite/accept/decline/end/signal` | ⇄ | WebRTC signalling relay (media is peer-to-peer) |
| `music:set` (ack) / `music:state` | ⇄ | listen-together radio |
| `notification:new`, `activity:new`, `couple:updated` | ← | push updates |

## Consistency model
1. **Server authoritative.** Clients send *intents* (`{type:"swap", from, to}`), never states or scores.
   The engine validates every intent. Results are computed on the server.
2. **Idempotency.** Every action carries a client-generated `actionId`. The last 50 ids are stored in the session,
   so duplicates (retries, reconnect replays, double taps) return the current state without re-applying.
3. **Optimistic concurrency.** Saves are conditional on `version`. When partners move at the same moment, one
   write wins and the other request reloads and re-applies its action on top (up to 4 attempts). Order is
   deterministic and no move is lost or applied twice. This is covered by a test.
4. **Ordering per client.** The browser queues actions and sends them one at a time.
5. **Optimistic UI** (only for games without secrets: puzzle, maze). The browser predicts with the same engine,
   shows `server state + pending predictions`, and reconciles on every ack or push. Updates never go backwards
   (version check). Illegal moves are rejected locally before any network call.
6. **Redaction.** Each player gets `engine.getPlayerView(state, index)`. The hangman answer, face-down cards and
   the partner's quiz answers never reach the browser.

## Reconnection & resilience
- On reconnect the client re-emits `session:join`, receives the latest DTO, and replaces its state.
- If sockets are unavailable (corporate proxies, serverless hosting without the realtime server), actions fall back
  to HTTP and two-player games poll every 4 seconds. Notifications still work through REST.
- Presence "offline" is debounced by 4 seconds so page reloads don't flicker.
- Everything important is persisted to MongoDB before it is broadcast, so a server restart loses nothing except ephemeral
  presence, cursors and music state.

## Modes
- **Solo:** one player per session.
- **Co-op:** one session per couple, level and mode. Both partners act; engines use `actor.index` (separate maze
  characters, shared puzzle board, turn-taking memory cards).
- **Competitive:** a `challenge` carries a seed, so each partner plays an **identical** level in their own session.
  The live opponent progress is pushed via `challenge:progress`, and the platform settles the winner when both finish.
- **Async:** turn-based sessions (`getStatus().turn/waitingFor`). The waiting partner gets a notification and can
  continue any time later.

## Scaling out
Run several instances behind a load balancer with sticky sessions, and add the Socket.IO Redis adapter
(`@socket.io/redis-adapter`) so room broadcasts reach every node. Move the in-memory rate limiter and
music state to Redis. Session consistency is already guaranteed by MongoDB (versioned writes), not by process memory.
