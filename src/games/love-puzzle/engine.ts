import { z } from "zod";
import { defineGame, GameRuleError, type GameResult, type StatusInfo } from "../core/types";
import { createRng, shuffle } from "../core/rng";
import { standardScore, starsFromRatio } from "../core/scoring";
import { loveLevels } from "./levels";
import { lovePuzzleMeta } from "./meta";
import { BUILTIN_PUZZLE_IMAGES } from "./images";

export const puzzleConfigSchema = z.object({
  rows: z.number().int().min(2).max(10),
  cols: z.number().int().min(2).max(10),
  /** target completion time in seconds — beyond it the score decays slowly */
  parTimeSec: z.number().int().min(10).max(3600),
  maxHints: z.number().int().min(0).max(10),
});
export type PuzzleConfig = z.infer<typeof puzzleConfigSchema>;

export const puzzleOptionsSchema = z.object({
  /** "builtin:<id>" or "media:<id>" */
  image: z
    .string()
    .max(80)
    .regex(/^(builtin:[a-z0-9-]+|media:[a-f0-9]{24})$/)
    .default("builtin:sunset-hearts"),
});
export type PuzzleOptions = z.infer<typeof puzzleOptionsSchema>;

export const puzzleActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("swap"), from: z.number().int().min(0).max(99), to: z.number().int().min(0).max(99) }),
  z.object({ type: z.literal("hint") }),
]);
export type PuzzleAction = z.infer<typeof puzzleActionSchema>;

export interface PuzzleState {
  rows: number;
  cols: number;
  image: string;
  /** board[position] = pieceId ; solved when board[i] === i */
  board: number[];
  moves: number;
  hintsUsed: number;
  maxHints: number;
  hint: { piece: number; target: number } | null;
  parTimeMs: number;
  /** minimum swaps needed from the initial shuffle (n − cycles) */
  optimalMoves: number;
  lastMove: { from: number; to: number; by: number } | null;
}

export function minSwaps(board: number[]): number {
  const seen = new Array(board.length).fill(false);
  let cycles = 0;
  for (let i = 0; i < board.length; i++) {
    if (seen[i]) continue;
    cycles++;
    let j = i;
    while (!seen[j]) {
      seen[j] = true;
      j = board[j];
    }
  }
  return board.length - cycles;
}

export function isSolved(board: number[]) {
  return board.every((p, i) => p === i);
}

export const lovePuzzle = defineGame<PuzzleConfig, PuzzleState, PuzzleAction, PuzzleOptions>({
  slug: "love-puzzle",
  meta: lovePuzzleMeta,
  configSchema: puzzleConfigSchema,
  optionsSchema: puzzleOptionsSchema,
  actionSchema: puzzleActionSchema,
  levels: loveLevels,
  optimistic: true,

  async resolveOptions(raw, services) {
    const opts = puzzleOptionsSchema.parse(raw ?? {});
    if (opts.image.startsWith("media:")) {
      await services.assertMediaAccess(opts.image.slice(6));
    } else if (!BUILTIN_PUZZLE_IMAGES.some((i) => `builtin:${i.id}` === opts.image)) {
      throw new GameRuleError("Unknown puzzle image");
    }
    return opts;
  },

  createInitialState({ seed, level, options }) {
    const { rows, cols, parTimeSec, maxHints } = level.config;
    const n = rows * cols;
    const rng = createRng(`${seed}:puzzle`);
    let board = shuffle(rng, Array.from({ length: n }, (_, i) => i));
    // guarantee a real puzzle: no more than 1/4 of pieces start in place, never solved
    let guard = 0;
    while ((isSolved(board) || board.filter((p, i) => p === i).length > Math.floor(n / 4)) && guard++ < 50) {
      board = shuffle(rng, board);
    }
    return {
      rows,
      cols,
      image: options?.image ?? "builtin:sunset-hearts",
      board,
      moves: 0,
      hintsUsed: 0,
      maxHints,
      hint: null,
      parTimeMs: parTimeSec * 1000,
      optimalMoves: minSwaps(board),
      lastMove: null,
    };
  },

  applyAction(state, action, actor) {
    if (isSolved(state.board)) throw new GameRuleError("Puzzle already solved");
    const n = state.board.length;
    if (action.type === "hint") {
      if (state.hintsUsed >= state.maxHints) throw new GameRuleError("No hints left");
      const target = state.board.findIndex((p, i) => p !== i);
      const piece = target; // the piece that belongs at `target`
      return { ...state, hintsUsed: state.hintsUsed + 1, hint: { piece, target } };
    }
    const { from, to } = action;
    if (from >= n || to >= n || from === to) throw new GameRuleError("Invalid move");
    if (state.board[from] === from || state.board[to] === to) {
      throw new GameRuleError("That piece is already locked in place");
    }
    const board = state.board.slice();
    [board[from], board[to]] = [board[to], board[from]];
    const hint = state.hint && board[state.hint.target] === state.hint.target ? null : state.hint;
    return { ...state, board, moves: state.moves + 1, hint, lastMove: { from, to, by: actor.index } };
  },

  getStatus(state): StatusInfo {
    const correct = state.board.filter((p, i) => p === i).length;
    return {
      status: isSolved(state.board) ? "completed" : "active",
      progress: correct / state.board.length,
    };
  },

  computeResult(state, { elapsedMs }): GameResult {
    const n = state.board.length;
    const optimal = Math.max(1, state.optimalMoves);
    const ratio = state.moves / optimal;
    let stars = starsFromRatio(ratio, 1.15, 1.6);
    if (elapsedMs > state.parTimeMs * 2) stars = Math.min(stars, 2);
    if (state.hintsUsed > 0) stars = Math.min(stars, 2);
    const score = standardScore({
      base: 100 * n,
      extraMoves: state.moves - optimal,
      movePenalty: 25,
      elapsedMs,
      parTimeMs: state.parTimeMs,
      timePenaltyPerSec: 2,
      hintsUsed: state.hintsUsed,
      hintPenalty: 75,
    });
    return {
      score,
      stars,
      perfect: stars === 3 && state.hintsUsed === 0,
      stats: { moves: state.moves, optimalMoves: optimal, pieces: n, hintsUsed: state.hintsUsed, timeMs: elapsedMs },
    };
  },

  getPlayerView(state) {
    return state;
  },
});
