/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  GAME REGISTRY (engines)
 * ─────────────────────────────────────────────────────────────────────────────
 * The single place where game modules are plugged into the platform.
 * To add a game: create `src/games/<slug>/` implementing `GameEngine`, then add
 * ONE line below (and one line in `client-registry.tsx` for its UI).
 * Everything else — library, dashboard, sessions, multiplayer, XP, admin —
 * discovers games through this registry + the `games` collection in MongoDB.
 */
import type { GameEngine } from "./core/types";
import { lovePuzzle } from "./love-puzzle/engine";
import { loveHangman } from "./love-hangman/engine";
import { knowMeQuiz } from "./know-me-quiz/engine";
import { matchMyHeart } from "./match-my-heart/engine";
import { findMyHeart } from "./find-my-heart/engine";

const modules: GameEngine[] = [
  lovePuzzle,
  loveHangman,
  knowMeQuiz,
  matchMyHeart,
  findMyHeart,
  // ← register new game engines here
];

const registry = new Map<string, GameEngine>();
for (const m of modules) {
  if (registry.has(m.slug)) throw new Error(`Duplicate game slug: ${m.slug}`);
  if (m.slug !== m.meta.slug) throw new Error(`Slug mismatch in module ${m.slug}`);
  registry.set(m.slug, m);
}

export function getEngine(slug: string): GameEngine | undefined {
  return registry.get(slug);
}

export function requireEngine(slug: string): GameEngine {
  const e = registry.get(slug);
  if (!e) throw new Error(`No game module registered for "${slug}"`);
  return e;
}

export function listEngines(): GameEngine[] {
  return [...registry.values()];
}
