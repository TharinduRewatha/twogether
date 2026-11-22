# 💞 Twogether — games for couples, together from anywhere

Twogether is a multiplayer gaming platform for couples, especially long-distance couples.
Partners pair their accounts and then play **five original games (50 levels)** together: live in co-op,
as duels on identical levels, or turn-based across time zones. It also includes **chat**,
**voice/video calls**, and **"listen together" internet radio**.

> Made with 💗 by Chamya + Rewatha — for all the lovers in the world.

| | |
|---|---|
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn-style components (Radix), Framer Motion, Lucide |
| **Backend** | Next.js route handlers + a service layer, Node.js, Socket.IO (same process) |
| **Database** | MongoDB Atlas via Mongoose |
| **Auth** | Auth.js v5: email + password, Google, Sign in with Apple |
| **Media** | MongoDB (default) or Cloudinary (signed, private delivery) |
| **Realtime** | Socket.IO: game rooms, presence, chat, WebRTC call signalling, synced radio |
| **Tests** | Vitest: engine rules, all 50 levels played by bots, MongoDB integration tests, plus an end-to-end smoke script |

---

## Features

- **5 games × 10 levels**, each with progressive difficulty, scoring, stars, XP, hints, save & resume, replay, sound with a mute toggle, and touch + keyboard controls
  - 🧩 **Love Puzzle**: photo jigsaw from 4 to 64 pieces; drag-and-drop or tap-to-swap; your own photos or 8 built-in illustrations
  - 🔤 **Love Hangman**: romantic word game with a heart character; partners can write custom secret words for each other
  - 💬 **How Well Do You Know Me?**: async couples quiz; answers stay hidden until the reveal; custom questions
  - 🃏 **Match My Heart**: memory cards in 6 themes (including your photos); turn-based co-op
  - 🗺️ **Find My Heart**: mazes with keys, locked gates, teleporters, thorns and timers; co-op with two characters
- **Multiplayer**: solo, real-time co-op, competitive duels (same seed), and async turns. The server is authoritative, actions are idempotent, and updates use optimistic concurrency.
- **Couples**: invite codes and links, couple profile, couple streaks, statistics, activity feed, notifications, daily and weekly challenges
- **Gamification**: XP and player levels, 20 achievements, couple and per-game leaderboards
- **Communication**: live chat (typing indicators, read receipts, reporting), WebRTC voice and video calls, synced radio via the open-source [Radio Browser](https://www.radio-browser.info/) API
- **Admin**: install and publish game modules, edit metadata and thumbnails, enable modes, reorder the library, manage categories, create/edit/publish levels with live schema validation, manage users, moderate reports
- **SEO**: SSR/ISR pages, 7 landing pages, a blog, sitemap, robots.txt, canonical URLs, Open Graph and Twitter cards, JSON-LD (Organization, WebSite, FAQPage, BreadcrumbList, VideoGame, BlogPosting), playable guest previews
- **Security & privacy**: bcrypt, Zod validation everywhere, rate limiting, same-origin CSRF checks, socket token auth, private couple rooms, upload validation by magic bytes, data export and account deletion

---

## Quick start (macOS)

### 1. Prerequisites
- **Node.js 20.9+** (22 LTS recommended): `node -v`. Install with `brew install node@22` or from [nodejs.org](https://nodejs.org).
- A **MongoDB Atlas** cluster (the free M0 tier works).
- **VS Code** (optional): open the folder and accept the recommended extensions.

### 2. Install
```bash
cd twogether
npm install
```

### 3. Configure environment
```bash
cp .env.example .env.local
```
Then edit `.env.local`:
- `MONGODB_URI`: your Atlas connection string, including a database name, e.g. `mongodb+srv://USER:PASS@cluster.xxxx.mongodb.net/twogether?retryWrites=true&w=majority`
  - In Atlas → *Network Access*, allow your current IP (or `0.0.0.0/0` for development).
- `AUTH_SECRET`: generate one with `npx auth secret` or `openssl rand -base64 32`
- `ADMIN_EMAILS`: your email, so you get the admin dashboard after signing up
- Optional: Google / Apple / SMTP / Cloudinary / TURN keys (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md))

### 4. Seed the database (games, 50 levels, categories, achievements)
```bash
npm run seed
```

### 5. Run everything (web app + API + Socket.IO on one port)
```bash
npm run dev
```
Open **http://localhost:3000**.

**To try two-player mode on one Mac**, open a normal window and a private/incognito window, sign up as two
different users, copy the invite code from the Couple page in one window, and enter it in the other.
Then start a co-op game, chat, or call.

> Without SMTP configured, verification and password-reset emails are **printed in the terminal** running `npm run dev`.

---

## npm scripts

| Script | What it does |
|---|---|
| `npm run dev` | Starts Next.js + Socket.IO together (`server.ts`) on `PORT` (3000) |
| `npm run build` | Production build |
| `npm start` | Runs the production server (Next.js + Socket.IO) |
| `npm run realtime` | Runs **only** the Socket.IO server (for Vercel-hosted frontends) |
| `npm run seed` | Idempotent seed; keeps admin edits |
| `npm run seed:reset` | Re-applies code defaults to game metadata and levels |
| `npm run validate-levels` | Validates every level in MongoDB against its game module |
| `npm run make-admin -- you@example.com` | Promotes a user to admin |
| `npm test` | Unit + level + MongoDB integration tests (in-memory MongoDB) |
| `npm run smoke` | End-to-end smoke test against a running server |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |

---

## Project structure

```
server.ts                      # combined HTTP server: Next.js + Socket.IO
src/
  app/
    (marketing)/               # public SSR/ISR pages: landing, games, SEO pages, blog, legal
    (auth)/                    # login, signup, forgot/reset password, verify email
    (app)/                     # private app: dashboard, play, couple, challenges, memories, admin…
    api/                       # route handlers (thin — they call services)
    sitemap.ts robots.ts opengraph-image.tsx
  games/
    core/                      # THE GAME MODULE CONTRACT (types), seeded RNG, scoring helpers
    registry.ts                # engine registry (server + shared)
    client-registry.ts         # UI registry (lazy-loaded per game)
    client-types.ts            # client-side contract (Board, Setup, predict)
    love-puzzle/ love-hangman/ know-me-quiz/ match-my-heart/ find-my-heart/
      engine.ts meta.ts levels.ts client/index.tsx
  server/
    services/                  # sessions, rewards, xp, achievements, challenges, couples, media, chat, admin…
    realtime/                  # Socket.IO server, auth tokens, event bus
    http.ts                    # API wrapper: auth, CSRF, rate limits, errors
    seed.ts
  models/                      # Mongoose schemas
  components/                  # ui/ layout/ marketing/ game/ comms/ app/ admin/
  hooks/ lib/ content/
tests/                         # vitest suites
scripts/                       # seed, make-admin, validate-levels, smoke-e2e
docs/                          # architecture & guides
```

## Documentation
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): system design and request flows
- [docs/ADDING_NEW_GAMES.md](docs/ADDING_NEW_GAMES.md): **step-by-step guide to adding games**
- [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md): collections, fields, indexes
- [docs/MULTIPLAYER_ARCHITECTURE.md](docs/MULTIPLAYER_ARCHITECTURE.md): sockets, sync, consistency
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): production deployment, OAuth, Cloudinary, TURN
- [docs/DEPLOY_ORACLE.md](docs/DEPLOY_ORACLE.md): **free 24/7 hosting on Oracle Cloud, step by step**

## Testing
```bash
npm test          # 98 tests: engines, all 50 levels played to completion by bots, MongoDB persistence
npm run dev       # in one terminal…
npm run smoke     # …and the 40-check end-to-end smoke test in another
```
`npm test` uses `mongodb-memory-server`, which downloads a MongoDB binary on the first run. No Atlas access is needed.
