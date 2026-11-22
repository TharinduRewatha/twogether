import { z } from "zod";
import { defineGame, GameRuleError, type GameResult, type StatusInfo } from "../core/types";
import { createRng, pickN, shuffle } from "../core/rng";
import { standardScore, starsFromRatio } from "../core/scoring";
import { memoryLevels } from "./levels";
import { matchMyHeartMeta } from "./meta";
import { MEMORY_THEMES, type MemoryThemeId } from "./themes";

export const memoryConfigSchema = z.object({
  pairs: z.number().int().min(2).max(24),
  parTimeSec: z.number().int().min(10).max(3600),
});
export type MemoryConfig = z.infer<typeof memoryConfigSchema>;

export const memoryOptionsSchema = z.object({
  theme: z.enum(["hearts", "romantic", "animals", "travel", "cute", "memories"]).default("hearts"),
  /** resolved by the server for the "memories" theme */
  mediaIds: z.array(z.string().regex(/^[a-f0-9]{24}$/)).max(24).optional(),
});
export type MemoryOptions = z.infer<typeof memoryOptionsSchema>;

export const memoryActionSchema = z.object({ type: z.literal("flip"), index: z.number().int().min(0).max(47) });
export type MemoryAction = z.infer<typeof memoryActionSchema>;

export interface MemoryCard {
  symbol: string;
  matchedBy: number | null;
}

export interface MemoryState {
  cards: MemoryCard[];
  faceUp: number[];
  moves: number;
  mismatches: number;
  turn: number;
  playerCount: number;
  pairsBy: number[];
  parTimeMs: number;
  theme: MemoryThemeId;
  lastMismatch: [number, number] | null;
}

export const matchMyHeart = defineGame<MemoryConfig, MemoryState, MemoryAction, MemoryOptions>({
  slug: "match-my-heart",
  meta: matchMyHeartMeta,
  configSchema: memoryConfigSchema,
  optionsSchema: memoryOptionsSchema,
  actionSchema: memoryActionSchema,
  levels: memoryLevels,

  async resolveOptions(raw, services) {
    const opts = memoryOptionsSchema.parse(raw ?? {});
    if (opts.theme !== "memories") return { theme: opts.theme };
    const mediaIds = await services.listCoupleMediaIds(24);
    if (mediaIds.length < 2) throw new GameRuleError("Upload at least 2 photos in Our Memories to use this theme");
    return { theme: "memories", mediaIds };
  },

  createInitialState({ seed, level, options, players }) {
    const { pairs, parTimeSec } = level.config;
    const rng = createRng(`${seed}:memory`);
    const theme = (options?.theme ?? "hearts") as MemoryThemeId;
    let symbols: string[];
    if (theme === "memories" && options?.mediaIds?.length) {
      const photos = pickN(rng, options.mediaIds, pairs).map((id) => `media:${id}`);
      const filler = MEMORY_THEMES.hearts.symbols.filter((s) => !photos.includes(s));
      symbols = [...photos, ...pickN(rng, filler, pairs - photos.length)];
    } else {
      const pool = MEMORY_THEMES[theme === "memories" ? "hearts" : theme].symbols;
      symbols = pickN(rng, pool, pairs);
      // themes have ≥ 24 symbols, but stay safe if an admin raises "pairs"
      while (symbols.length < pairs) symbols.push(`#${symbols.length}`);
    }
    const cards = shuffle(rng, [...symbols, ...symbols]).map((symbol) => ({ symbol, matchedBy: null }));
    return {
      cards,
      faceUp: [],
      moves: 0,
      mismatches: 0,
      turn: 0,
      playerCount: Math.max(1, players.length),
      pairsBy: players.map(() => 0),
      parTimeMs: parTimeSec * 1000,
      theme,
      lastMismatch: null,
    };
  },

  applyAction(state, action, actor) {
    const { index } = action;
    const card = state.cards[index];
    if (!card) throw new GameRuleError("No card there");
    if (state.playerCount > 1 && actor.index !== state.turn) throw new GameRuleError("It's your partner's turn");
    if (card.matchedBy !== null) throw new GameRuleError("Already matched");
    // a revealed mismatch flips back as soon as the next card is chosen
    let faceUp = state.faceUp.length === 2 ? [] : state.faceUp.slice();
    if (faceUp.includes(index)) throw new GameRuleError("That card is already face up");
    faceUp.push(index);
    if (faceUp.length < 2) return { ...state, faceUp, lastMismatch: null };

    const [a, b] = faceUp;
    const moves = state.moves + 1;
    if (state.cards[a].symbol === state.cards[b].symbol) {
      const cards = state.cards.slice();
      cards[a] = { ...cards[a], matchedBy: actor.index };
      cards[b] = { ...cards[b], matchedBy: actor.index };
      const pairsBy = state.pairsBy.slice();
      pairsBy[actor.index] = (pairsBy[actor.index] ?? 0) + 1;
      return { ...state, cards, faceUp: [], moves, pairsBy, lastMismatch: null };
    }
    faceUp = [a, b];
    return {
      ...state,
      faceUp,
      moves,
      mismatches: state.mismatches + 1,
      turn: (state.turn + 1) % state.playerCount,
      lastMismatch: [a, b],
    };
  },

  getStatus(state): StatusInfo {
    const matched = state.cards.filter((c) => c.matchedBy !== null).length;
    return {
      status: matched === state.cards.length ? "completed" : "active",
      progress: matched / state.cards.length,
      turn: state.playerCount > 1 ? state.turn : null,
    };
  },

  computeResult(state, { elapsedMs }): GameResult {
    const pairs = state.cards.length / 2;
    const ratio = state.moves / pairs;
    const stars = starsFromRatio(ratio, 1.5, 2.3);
    const score = standardScore({
      base: 150 * pairs,
      extraMoves: state.moves - pairs,
      movePenalty: 30,
      elapsedMs,
      parTimeMs: state.parTimeMs,
      timePenaltyPerSec: 2,
    });
    return {
      score,
      stars,
      perfect: state.mismatches === 0 || stars === 3,
      stats: { moves: state.moves, pairs, mismatches: state.mismatches, timeMs: elapsedMs },
      playerScores: state.playerCount > 1 ? Object.fromEntries(state.pairsBy.map((p, i) => [String(i), p])) : undefined,
    };
  },

  getPlayerView(state) {
    return {
      ...state,
      cards: state.cards.map((c, i) => ({
        symbol: c.matchedBy !== null || state.faceUp.includes(i) ? c.symbol : null,
        matchedBy: c.matchedBy,
      })),
    };
  },
});

export type MemoryView = Omit<MemoryState, "cards"> & { cards: Array<{ symbol: string | null; matchedBy: number | null }> };
