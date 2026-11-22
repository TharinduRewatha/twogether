import type { GameMeta } from "../core/types";

export const matchMyHeartMeta: GameMeta = {
  slug: "match-my-heart",
  name: "Match My Heart",
  tagline: "Flip, remember, match — with your own photos.",
  description:
    "A cosy memory card game with hearts, travel, animals and cute themes — or turn your shared photos into the deck. Take turns as a team or race each other.",
  thumbnail: "/games/match-my-heart.svg",
  categories: ["memory", "cooperative", "competitive"],
  difficulty: "easy",
  supportedModes: ["solo", "coop", "competitive"],
  minPlayers: 1,
  accent: "from-pink-300 via-rose-200 to-amber-200",
  previewable: true,
  howToPlay: [
    "Flip two cards. If they match, they stay face up.",
    "If not, remember where they were — they flip back on your next pick.",
    "Fewer moves and faster times earn more stars.",
    "In co-op you take turns on one board; a miss passes the turn to your partner.",
    "Choose the 'Our Photos' theme to play with pictures from Our Memories.",
  ],
  seo: {
    title: "Match My Heart — a memory matching game for couples",
    description:
      "A free online memory card game for couples with heart, travel, animal and cute themes — or use your own photos. Take turns together or compete.",
    body: [
      "Match My Heart is the memory game you played as a kid, redesigned for two. Flip a pair, remember the misses, and clear the board in as few moves as you can.",
      "Play co-op and you take turns on the same board in real time — a miss passes the turn to your partner, so you'll want to remember their misses too. Or race separately on the same shuffle and compare moves.",
      "The most-loved theme is your own: upload photos to Our Memories and every match becomes a little trip down memory lane.",
    ],
  },
};
