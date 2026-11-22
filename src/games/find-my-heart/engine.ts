import { z } from "zod";
import { defineGame, GameRuleError, type GameResult, type StatusInfo } from "../core/types";
import { starsFromRatio, standardScore } from "../core/scoring";
import { DIRS, THORN_PENALTY, findAll, isDoor, isKey, keyFor, posKey, teleportTarget, tileAt, validateLayout, type Dir, type Pos } from "./grid";
import { solveMaze } from "./solver";
import { mazeLevels } from "./levels";
import { findMyHeartMeta } from "./meta";

export const mazeConfigSchema = z
  .object({
    layout: z.array(z.string().min(3).max(61)).min(3).max(61),
    parTimeSec: z.number().int().min(5).max(3600),
    /** null ⇒ untimed */
    timeLimitSec: z.number().int().min(10).max(3600).nullable().default(null),
  })
  .superRefine((cfg, ctx) => {
    const err = validateLayout(cfg.layout);
    if (err) return ctx.addIssue({ code: "custom", message: err, path: ["layout"] });
    const S = findAll(cfg.layout, "S")[0];
    if (solveMaze(cfg.layout, S) === null) ctx.addIssue({ code: "custom", message: "Maze is not solvable from S", path: ["layout"] });
    const P = findAll(cfg.layout, "P")[0];
    if (P && solveMaze(cfg.layout, P) === null) ctx.addIssue({ code: "custom", message: "Maze is not solvable from P", path: ["layout"] });
  });
export type MazeConfig = z.infer<typeof mazeConfigSchema>;

export const mazeOptionsSchema = z.object({});
export type MazeOptions = z.infer<typeof mazeOptionsSchema>;

export const mazeActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("move"), dir: z.enum(["up", "down", "left", "right"]) }),
  /** sent by the client when its countdown hits zero so the server can settle a timed level */
  z.object({ type: z.literal("tick") }),
]);
export type MazeAction = z.infer<typeof mazeActionSchema>;

export interface MazeState {
  layout: string[];
  positions: Pos[];
  reached: boolean[];
  keys: string[];
  /** door / key tiles that are now open floor */
  cleared: string[];
  moves: number;
  movesBy: number[];
  penalties: number;
  optimalMoves: number;
  parTimeMs: number;
  timeLimitMs: number | null;
  timedOut: boolean;
  lastEvent: { type: "key" | "door" | "teleport" | "thorn" | "heart"; by: number; at: Pos } | null;
}

export function tileFor(state: Pick<MazeState, "layout" | "cleared">, p: Pos) {
  const ch = tileAt(state.layout, p);
  return state.cleared.includes(posKey(p)) ? "." : ch;
}

export const findMyHeart = defineGame<MazeConfig, MazeState, MazeAction, MazeOptions>({
  slug: "find-my-heart",
  meta: findMyHeartMeta,
  configSchema: mazeConfigSchema,
  optionsSchema: mazeOptionsSchema,
  actionSchema: mazeActionSchema,
  levels: mazeLevels,
  optimistic: true,
  usesWallClock: (state) => state.timeLimitMs !== null,

  createInitialState({ level, players }) {
    const { layout, parTimeSec, timeLimitSec } = level.config;
    const S = findAll(layout, "S")[0];
    const P = findAll(layout, "P")[0] ?? S;
    const coop = players.length > 1;
    const positions = coop ? [S, P] : [S];
    const optimalMoves = positions.reduce((sum, p) => sum + (solveMaze(layout, p) ?? 0), 0);
    return {
      layout,
      positions,
      reached: positions.map(() => false),
      keys: [],
      cleared: [],
      moves: 0,
      movesBy: positions.map(() => 0),
      penalties: 0,
      optimalMoves,
      parTimeMs: parTimeSec * 1000 * (coop ? 1.3 : 1),
      timeLimitMs: timeLimitSec ? timeLimitSec * 1000 : null,
      timedOut: false,
      lastEvent: null,
    };
  },

  applyAction(state, action, actor, { elapsedMs }) {
    if (state.timedOut) throw new GameRuleError("Time's up!");
    if (state.reached.every(Boolean)) throw new GameRuleError("You already found the heart");
    if (state.timeLimitMs !== null && elapsedMs > state.timeLimitMs) {
      return { ...state, timedOut: true, lastEvent: null };
    }
    if (action.type === "tick") return state;
    const me = actor.index;
    if (me >= state.positions.length) throw new GameRuleError("You are not in this maze");
    if (state.reached[me]) throw new GameRuleError("You're already at the heart — wait for your partner!");
    const d = DIRS[action.dir as Dir];
    const from = state.positions[me];
    let to: Pos = { r: from.r + d.r, c: from.c + d.c };
    const ch = tileFor(state, to);
    if (ch === "#") throw new GameRuleError("Bump! That's a wall");

    const keys = state.keys.slice();
    const cleared = state.cleared.slice();
    let penalties = state.penalties;
    let lastEvent: MazeState["lastEvent"] = null;

    if (isDoor(ch)) {
      if (!keys.includes(keyFor(ch))) throw new GameRuleError(`Locked — find the ${keyFor(ch).toUpperCase()} key first`);
      cleared.push(posKey(to));
      lastEvent = { type: "door", by: me, at: to };
    } else if (isKey(ch)) {
      keys.push(ch);
      cleared.push(posKey(to));
      lastEvent = { type: "key", by: me, at: to };
    } else if (ch === "*") {
      penalties += THORN_PENALTY;
      lastEvent = { type: "thorn", by: me, at: to };
    }
    const tp = teleportTarget(state.layout, to);
    if (tp) {
      to = tp;
      lastEvent = { type: "teleport", by: me, at: to };
    }
    const positions = state.positions.slice();
    positions[me] = to;
    const reached = state.reached.slice();
    if (tileAt(state.layout, to) === "H") {
      reached[me] = true;
      lastEvent = { type: "heart", by: me, at: to };
    }
    const movesBy = state.movesBy.slice();
    movesBy[me] += 1;
    return { ...state, positions, reached, keys, cleared, penalties, moves: state.moves + 1, movesBy, lastEvent };
  },

  getStatus(state): StatusInfo {
    if (state.timedOut) return { status: "failed", progress: 0 };
    const done = state.reached.every(Boolean);
    const progress = state.optimalMoves ? Math.min(0.95, state.moves / (state.optimalMoves * 1.3)) : 0;
    return { status: done ? "completed" : "active", progress: done ? 1 : progress };
  },

  computeResult(state, { elapsedMs }): GameResult {
    const effective = state.moves + state.penalties;
    const optimal = Math.max(1, state.optimalMoves);
    let stars = starsFromRatio(effective / optimal, 1.25, 2);
    if (elapsedMs > state.parTimeMs * 2) stars = Math.min(stars, 2);
    const score = standardScore({
      base: 20 * optimal + 200,
      extraMoves: effective - optimal,
      movePenalty: 6,
      elapsedMs,
      parTimeMs: state.parTimeMs,
      timePenaltyPerSec: 2,
    });
    return {
      score,
      stars,
      perfect: effective === optimal,
      stats: { moves: state.moves, optimalMoves: optimal, penalties: state.penalties, timeMs: elapsedMs },
    };
  },

  getPlayerView(state) {
    return state;
  },
});
