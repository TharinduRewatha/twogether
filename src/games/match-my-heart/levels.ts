import type { LevelDefinition, Difficulty } from "../core/types";
import type { MemoryConfig } from "./engine";

const table: Array<[pairs: number, par: number, title: string, d: Difficulty]> = [
  [3, 25, "First Flutter", "easy"],
  [4, 35, "Double Date", "easy"],
  [5, 45, "High Five", "easy"],
  [6, 60, "Half Dozen Hearts", "medium"],
  [8, 90, "Love Notes", "medium"],
  [10, 120, "Perfect Ten", "medium"],
  [12, 160, "Dozen Roses", "hard"],
  [15, 220, "Fifteen Flames", "hard"],
  [18, 290, "Memory Lane", "expert"],
  [20, 360, "Total Recall", "expert"],
];

export const memoryLevels: LevelDefinition<MemoryConfig>[] = table.map(([pairs, par, title, difficulty], i) => ({
  levelNumber: i + 1,
  title,
  difficulty,
  config: { pairs, parTimeSec: par },
  rewards: { xp: 35 + i * 18, perfectBonus: 15 + i * 5 },
}));
