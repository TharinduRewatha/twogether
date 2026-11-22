/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  GAME REGISTRY (client UI)
 * ─────────────────────────────────────────────────────────────────────────────
 * Maps each game slug to a lazily-loaded UI module, so a game's code is only
 * downloaded when someone plays it. Add ONE line here when you add a game.
 */
import type { GameClientModule } from "./client-types";

const loaders: Record<string, () => Promise<{ default: GameClientModule }>> = {
  "love-puzzle": () => import("./love-puzzle/client"),
  "love-hangman": () => import("./love-hangman/client"),
  "know-me-quiz": () => import("./know-me-quiz/client"),
  "match-my-heart": () => import("./match-my-heart/client"),
  "find-my-heart": () => import("./find-my-heart/client"),
  // ← register new game UIs here
};

const cache = new Map<string, GameClientModule>();

export async function loadGameClient(slug: string): Promise<GameClientModule | null> {
  if (cache.has(slug)) return cache.get(slug)!;
  const loader = loaders[slug];
  if (!loader) return null;
  const mod = (await loader()).default;
  cache.set(slug, mod);
  return mod;
}

export function hasGameClient(slug: string) {
  return slug in loaders;
}
