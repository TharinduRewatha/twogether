import type { GameMeta } from "../core/types";

export const loveHangmanMeta: GameMeta = {
  slug: "love-hangman",
  name: "Love Hangman",
  tagline: "Guess the word before the hearts run out.",
  description:
    "A romantic twist on the classic word game. Guess movies, love songs, famous couples and sweet phrases one letter at a time — or write a secret word for your partner to crack.",
  thumbnail: "/games/love-hangman.svg",
  categories: ["brain", "romantic", "competitive"],
  difficulty: "easy",
  supportedModes: ["solo", "coop", "competitive", "async"],
  minPlayers: 1,
  accent: "from-fuchsia-300 via-pink-300 to-rose-300",
  previewable: true,
  howToPlay: [
    "Guess one letter at a time — on the keyboard or by tapping.",
    "Every wrong guess breaks a heart. Lose them all and the round is over.",
    "Stuck? A hint first reveals a clue, then reveals a letter.",
    "Solve every word in the level to win. Fewer mistakes, more points.",
    "Send your partner a secret word of your own from the Challenges page.",
  ],
  seo: {
    title: "Love Hangman — a romantic word guessing game for couples",
    description:
      "Play a heart-filled version of hangman with your partner online: romantic movies, love songs, famous couples and custom secret words. Free, 10 levels.",
    body: [
      "Love Hangman keeps the simple joy of the classic guessing game but swaps the gallows for a row of hearts. Each wrong letter cracks one, so every guess feels a little dramatic.",
      "Levels move from gentle five-letter words through romantic movie titles, love songs and famous couples to long expressions with only a handful of hearts to spare.",
      "The best part is the custom mode: write a secret word or inside joke for your partner, add a cheeky clue, and see how long it takes them to crack it.",
    ],
  },
};
