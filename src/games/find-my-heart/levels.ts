import type { Difficulty, LevelDefinition } from "../core/types";
import type { MazeConfig } from "./engine";
import { generateMaze, type MazeGenParams } from "./generator";

/**
 * The initial 10 mazes are generated deterministically from these parameters
 * and stored in MongoDB as plain ASCII layouts — admins can then hand-edit any
 * layout from the dashboard (it is validated for solvability on save).
 */
const table: Array<{ title: string; d: Difficulty; gen: Omit<MazeGenParams, "seed">; par: number; limit: number | null }> = [
  { title: "Garden Path", d: "easy", gen: { width: 4, height: 4, braid: 0, keys: 0, teleporters: 0, thorns: 0 }, par: 20, limit: null },
  { title: "Winding Hedges", d: "easy", gen: { width: 5, height: 6, braid: 0, keys: 0, teleporters: 0, thorns: 0 }, par: 35, limit: null },
  { title: "Many Ways Home", d: "easy", gen: { width: 7, height: 7, braid: 8, keys: 0, teleporters: 0, thorns: 0 }, par: 45, limit: null },
  { title: "Rose Thorns", d: "medium", gen: { width: 7, height: 8, braid: 6, keys: 0, teleporters: 0, thorns: 8 }, par: 55, limit: null },
  { title: "Locked Gate", d: "medium", gen: { width: 8, height: 8, braid: 2, keys: 1, teleporters: 0, thorns: 4 }, par: 75, limit: null },
  { title: "Dead Ends", d: "medium", gen: { width: 9, height: 9, braid: 0, keys: 1, teleporters: 0, thorns: 4 }, par: 90, limit: null },
  { title: "Portals of Love", d: "hard", gen: { width: 9, height: 10, braid: 3, keys: 1, teleporters: 2, thorns: 5 }, par: 100, limit: null },
  { title: "The Grand Labyrinth", d: "hard", gen: { width: 11, height: 11, braid: 5, keys: 2, teleporters: 1, thorns: 6 }, par: 140, limit: null },
  { title: "Against the Clock", d: "expert", gen: { width: 10, height: 10, braid: 4, keys: 1, teleporters: 1, thorns: 4 }, par: 70, limit: 120 },
  { title: "Heart of the Maze", d: "expert", gen: { width: 12, height: 12, braid: 6, keys: 3, teleporters: 2, thorns: 8 }, par: 180, limit: 300 },
];

export const mazeLevels: LevelDefinition<MazeConfig>[] = table.map((l, i) => ({
  levelNumber: i + 1,
  title: l.title,
  difficulty: l.d,
  config: {
    layout: generateMaze({ seed: `find-my-heart-level-${i + 1}`, ...l.gen }),
    parTimeSec: l.par,
    timeLimitSec: l.limit,
  },
  rewards: { xp: 40 + i * 20, perfectBonus: 15 + i * 5 },
}));
