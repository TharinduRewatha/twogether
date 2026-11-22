import type { LevelDefinition, Difficulty } from "../core/types";
import type { PuzzleConfig } from "./engine";

const grid: Array<[rows: number, cols: number, par: number, hints: number, title: string, d: Difficulty]> = [
  [2, 2, 30, 1, "First Glance", "easy"],
  [2, 3, 45, 1, "Two Hearts", "easy"],
  [3, 3, 75, 2, "Sweet Nine", "easy"],
  [3, 4, 110, 2, "Postcard", "medium"],
  [4, 4, 160, 2, "Sixteen Kisses", "medium"],
  [4, 5, 220, 3, "Golden Hour", "medium"],
  [5, 5, 300, 3, "Starry Night", "hard"],
  [6, 6, 450, 3, "Mosaic of Us", "hard"],
  [7, 7, 640, 4, "Love Letters", "expert"],
  [8, 8, 900, 5, "Masterpiece", "expert"],
];

export const loveLevels: LevelDefinition<PuzzleConfig>[] = grid.map(([rows, cols, par, hints, title, difficulty], i) => ({
  levelNumber: i + 1,
  title,
  difficulty,
  config: { rows, cols, parTimeSec: par, maxHints: hints },
  rewards: { xp: 40 + i * 20, perfectBonus: 15 + i * 5 },
}));
