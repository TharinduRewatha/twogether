import type { GameMeta } from "../core/types";

export const findMyHeartMeta: GameMeta = {
  slug: "find-my-heart",
  name: "Find My Heart",
  tagline: "Two paths, one heart. Meet in the middle.",
  description:
    "A maze adventure with keys, locked gates, teleporters and thorny shortcuts. Find the heart alone, or each guide your own character through the maze until you both reach it.",
  thumbnail: "/games/find-my-heart.svg",
  categories: ["puzzle", "brain", "cooperative"],
  difficulty: "hard",
  supportedModes: ["solo", "coop", "competitive"],
  minPlayers: 1,
  accent: "from-indigo-300 via-violet-300 to-pink-300",
  previewable: true,
  timed: true,
  howToPlay: [
    "Move with the arrow keys / WASD, swipe on the board, or use the on-screen pad.",
    "Pick up keys to open gates of the same letter.",
    "Step on a numbered portal to jump to its twin.",
    "Thorns let you pass but add 3 penalty moves.",
    "In co-op each of you controls a character — keys are shared, and you win when both reach the heart.",
  ],
  seo: {
    title: "Find My Heart — a co-op maze game for couples",
    description:
      "A free two-player maze game for couples: each partner guides their own character through keys, gates and teleporters to reach the heart together.",
    body: [
      "Find My Heart is a maze game built around one idea: two people starting in different corners and working their way to the same place. In co-op, each of you controls your own character, and the keys either of you collects open gates for both.",
      "The ten mazes start as gentle garden paths and introduce one new idea at a time — loops with multiple routes, thorny shortcuts, locked gates, dead ends, teleporters — until a final timed labyrinth combines everything.",
      "Every maze is checked for solvability, and your score rewards finding the shortest route, so there's always a reason to replay a level together.",
    ],
  },
};
