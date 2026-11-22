# Adding a new game to Twogether

Twogether is a **plugin-style platform**. Each game is an independent module that implements a standard
contract. The core platform handles everything around the game:

| Core platform (you don't touch it) | Your game module (you write it) |
|---|---|
| auth, couple pairing, rooms, sockets, presence | game rules: state, actions, scoring |
| sessions, persistence, save & resume, idempotency | level configuration schema + 10 starter levels |
| XP, achievements, streaks, leaderboards, notifications | rendering (a React `Board`) |
| challenges/duels, daily challenge, admin, SEO pages | optional: setup options, optimistic prediction |

Adding a game takes **one folder + two registration lines**. You never edit sessions, the dashboard,
the library, or the landing page; they discover games from the registry and MongoDB.

> **Honest limits:** level *content* (word lists, grid sizes, maze layouts, rewards, questions, difficulty)
> can be changed from the admin dashboard without code. **New mechanics always need a code module.** A
> database row can't invent a new kind of game.

---

## 0. Pick a slug

Lowercase and kebab-case, unique: e.g. `love-letters`. It is the folder name, the URL (`/games/love-letters`)
and the MongoDB key.

## 1. Create the module files

```
src/games/love-letters/
  meta.ts          # metadata (name, description, modes, SEO copy…)
  levels.ts        # the 10 initial levels
  engine.ts        # rules — pure TypeScript, no React, no database
  client/index.tsx # UI — React Board (+ optional Setup, predict)
public/games/love-letters.svg   # thumbnail (640×400 recommended)
```

## 2. Write the metadata (`meta.ts`)

```ts
import type { GameMeta } from "../core/types";

export const loveLettersMeta: GameMeta = {
  slug: "love-letters",
  name: "Love Letters",
  tagline: "Unscramble the words your partner wrote.",
  description: "…shown on cards and the game page…",
  thumbnail: "/games/love-letters.svg",
  categories: ["brain", "romantic"],           // slugs from the categories collection
  difficulty: "medium",
  supportedModes: ["solo", "coop", "competitive"], // what the CODE supports
  minPlayers: 1,                                // 2 = needs a partner (e.g. quiz)
  accent: "from-rose-300 via-pink-300 to-violet-300",
  previewable: true,                            // guest preview on the public page
  howToPlay: ["…", "…"],
  seo: { title: "…", description: "…", body: ["unique paragraph", "…"] },
};
```

## 3. Implement the engine (`engine.ts`)

The engine is the **server-authoritative** rulebook. The platform calls it for every action, both from
Socket.IO and from the HTTP fallback. It must be **pure and deterministic**: no `Math.random()`, no
`Date.now()`, and no mutation of the input state.

```ts
import { z } from "zod";
import { defineGame, GameRuleError } from "../core/types";
import { createRng, shuffle } from "../core/rng";
import { standardScore, starsFromRatio } from "../core/scoring";
import { loveLettersMeta } from "./meta";
import { loveLettersLevels } from "./levels";

// 1) Level configuration — validated whenever an admin saves a level
export const configSchema = z.object({ words: z.array(z.string().min(2)).min(1), parTimeSec: z.number().int() });
// 2) Player options chosen before starting (image, theme…). Use z.object({}) if none.
export const optionsSchema = z.object({});
// 3) Every action a client can send — anything else is rejected
export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("place"), from: z.number().int(), to: z.number().int() }),
]);

export const loveLetters = defineGame({
  slug: "love-letters",
  meta: loveLettersMeta,
  configSchema, optionsSchema, actionSchema,
  levels: loveLettersLevels,
  optimistic: true, // only if the player view === full state (no secrets)

  createInitialState({ seed, level, players }) {
    const rng = createRng(`${seed}:letters`); // same seed ⇒ same puzzle (duels!)
    return { letters: shuffle(rng, level.config.words[0].split("")), target: level.config.words[0], moves: 0, parTimeMs: level.config.parTimeSec * 1000 };
  },

  applyAction(state, action, actor /* {playerId, index} */, ctx /* {now, elapsedMs} */) {
    if (action.from === action.to) throw new GameRuleError("Pick two different letters"); // shown to the player
    const letters = state.letters.slice();
    [letters[action.from], letters[action.to]] = [letters[action.to], letters[action.from]];
    return { ...state, letters, moves: state.moves + 1 }; // NEW object
  },

  getStatus(state) {
    const done = state.letters.join("") === state.target;
    return { status: done ? "completed" : "active", progress: done ? 1 : 0.5 };
    // turn-based? also return `turn` (player index) and `waitingFor` (indices) → async notifications
  },

  computeResult(state, { elapsedMs }) {
    const optimal = state.target.length / 2;
    return {
      score: standardScore({ base: 500, extraMoves: state.moves - optimal, movePenalty: 20, elapsedMs, parTimeMs: state.parTimeMs, timePenaltyPerSec: 2 }),
      stars: starsFromRatio(state.moves / optimal, 1.2, 1.8),
      perfect: state.moves <= optimal,
      stats: { moves: state.moves, timeMs: elapsedMs }, // keys shown on the result screen
    };
  },

  getPlayerView(state, viewerIndex) {
    return state; // REDACT secrets here (hidden words, face-down cards, partner answers…)
  },
});
```

### Engine checklist
- [ ] Throw `GameRuleError` for illegal moves. The message reaches the player.
- [ ] Never trust the client: validate turn order (`actor.index`) and bounds.
- [ ] Hide secrets in `getPlayerView`. The browser only ever receives the view.
- [ ] Options that use the user's data (photos, custom questions) go through `resolveOptions(raw, services)`.
      Services such as `assertMediaAccess`, `listCoupleMediaIds` and `listCustomQuestions` enforce privacy.
- [ ] Partner-authored secrets come **only** from `services.trusted` (see Love Hangman's custom words).
- [ ] Timed levels: implement `usesWallClock(state)` so idle time still counts.

## 4. Create the 10 levels (`levels.ts`)

```ts
import type { LevelDefinition } from "../core/types";
export const loveLettersLevels: LevelDefinition[] = [
  { levelNumber: 1, title: "First Note", difficulty: "easy", config: { words: ["LOVE"], parTimeSec: 30 }, rewards: { xp: 40, perfectBonus: 15 } },
  // … up to level 10, each meaningfully harder
];
```
Guidelines: increase one dimension at a time (size, time pressure, new mechanic), and keep rewards rising.
These are the **seed defaults**. After seeding, MongoDB is the source of truth and admins can edit them.

## 5. Scoring & rewards
- `computeResult` returns `score`, `stars` (0–3), `perfect`, and `stats`. Use the helpers in `core/scoring.ts` for consistency.
- XP is granted by the platform from the level's `rewards`: full XP on first completion, 20% on replays,
  `perfectBonus` on the first perfect run, and +20% when played together. You don't write XP code.
- Achievements are generic. "Complete N levels of `<slug>`" works with no code: add an achievement with
  `criteria: { type: "gameLevels", value: 10, game: "love-letters" }` in `ACHIEVEMENT_DEFINITIONS`
  (`src/server/services/achievements.ts`) and re-run `npm run seed`.

## 6. Build the UI (`client/index.tsx`)

```tsx
"use client";
import type { BoardProps, GameClientModule } from "../../client-types";
import { loveLetters } from "../engine";

function Board({ view, send, isMyTurn, session, sfx, partnerCursor, sendCursor }: BoardProps<any, any>) {
  return (/* draw `view`; call send({ type: "place", from, to }) on input; sfx("tap") for feedback */);
}

const mod: GameClientModule = {
  Board,
  // Setup?: options UI shown on the level-select screen (value/onChange)
  // defaultOptions?: {...}
  predict: (view, action, me) => loveLetters.applyAction(view, action, { playerId: "me", index: me }, { now: Date.now(), elapsedMs: 0 }),
  engine: loveLetters as never, // enables the guest preview (only if previewable & no secrets)
};
export default mod;
```
The platform provides the header, timer, mute toggle, partner avatars, reconnect handling, result screen
with confetti, next level, replay and "challenge partner". Make controls work with **pointer events**
(mouse + touch) and, ideally, the keyboard.

## 7. Register the game (the only core edits)

`src/games/registry.ts`
```ts
import { loveLetters } from "./love-letters/engine";
const modules: GameEngine[] = [ /* …existing… */, loveLetters ];
```
`src/games/client-registry.ts`
```ts
"love-letters": () => import("./love-letters/client"),
```

## 8. Solo, co-op, competitive, async: how each mode works
| Mode | What you implement | What the platform does |
|---|---|---|
| **Solo** | nothing extra | one player, session keyed per user/level |
| **Co-op** | handle `actor.index` (e.g. separate characters, shared board); optional `turn` in `getStatus` | one shared session per couple; every move is broadcast to both players with per-player views |
| **Competitive** | make `createInitialState` depend only on `seed` + config | creates a challenge with a shared seed; each partner plays their own session; settles the winner |
| **Async** | `getStatus` returns `turn` / `waitingFor` | notifies the partner when it becomes their turn; either side can resume later |

List the modes in `meta.supportedModes`. Admins can then enable or disable each one per game.

## 9. Save & resume
Nothing to do. The full engine state is stored in `GameSessions.currentGameState` after **every accepted
action** (with optimistic concurrency), and reopening `/play/<id>` or starting the same level/mode resumes
it exactly. Keep your state JSON-serialisable: plain objects, arrays, numbers and strings (no `Map`/`Set`/`Date`).

## 10. Add it to MongoDB
Either:
- `npm run seed`: installs any new module **published**, with its 10 levels; or
- **Admin → Overview & games → "Add a new game" → Install as draft**: installs it privately, so you can review first.

## 11. Test it
1. Add your bot to `tests/helpers/bots.ts` (a function that returns a winning action from the full state).
   `tests/levels.test.ts` will then automatically play **all of your levels** to completion.
2. Add rule tests (illegal moves, redaction, scoring) in `tests/engines.test.ts`.
3. `npm test`, then `npm run validate-levels` against your database.
4. Manually: `npm run dev`, then play solo, then co-op with two browser windows (one incognito).

## 12. Publish
Admin → **Edit** the game: check the copy and thumbnail (upload one if needed), categories, and enabled modes,
and review the levels (each config is validated live). Then press **Publish**. The game appears automatically in the
library, dashboard recommendations, landing page, sitemap, daily-challenge rotation, duels, and leaderboards.
**Unpublish** hides it again without losing anyone's progress.
