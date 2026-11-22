import type { GameMeta } from "../core/types";

export const lovePuzzleMeta: GameMeta = {
  slug: "love-puzzle",
  name: "Love Puzzle",
  tagline: "Piece your favourite memories back together.",
  description:
    "A photo jigsaw for two. Pick a dreamy illustration or upload your own photo, then rebuild it piece by piece — alone, side by side in real time, or as a race.",
  thumbnail: "/games/love-puzzle.svg",
  categories: ["puzzle", "cooperative", "romantic"],
  difficulty: "medium",
  supportedModes: ["solo", "coop", "competitive"],
  minPlayers: 1,
  accent: "from-rose-300 via-pink-300 to-violet-300",
  previewable: true,
  howToPlay: [
    "Choose a built-in illustration or one of your shared photos.",
    "Drag a piece onto another to swap them — or tap one piece, then another.",
    "Pieces that land in the right spot lock in with a little sparkle.",
    "Use the preview and hints if you get stuck (hints cost a few points).",
    "In co-op, both of you move pieces on the same board in real time.",
  ],
  seo: {
    title: "Love Puzzle — an online photo jigsaw for couples",
    description:
      "Turn your favourite couple photo into a jigsaw and solve it together online, in real time, from anywhere. 10 levels from 4 to 64 pieces.",
    body: [
      "Love Puzzle turns a photo that matters to you — a first date, a trip, a silly selfie — into a jigsaw you can solve together even when you're in different cities. Every move you make appears instantly on your partner's screen, so it feels like sitting at the same table.",
      "The ten levels grow from a gentle four-piece warm-up to a 64-piece masterpiece. Pieces lock into place when they're right, a live preview is always one tap away, and a limited number of hints keep things moving when one of you gets stuck.",
      "Prefer a little rivalry? Race each other on the same shuffled puzzle and compare moves and times when you're both done.",
    ],
  },
};
