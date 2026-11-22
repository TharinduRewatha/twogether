import type { GameMeta } from "../core/types";

export const knowMeMeta: GameMeta = {
  slug: "know-me-quiz",
  name: "How Well Do You Know Me?",
  tagline: "Answer about yourself. Let them guess. Reveal together.",
  description:
    "The couples quiz that plays across time zones. One of you answers questions about yourself, the other guesses — then reveal side by side for a compatibility score and plenty of laughs.",
  thumbnail: "/games/know-me-quiz.svg",
  categories: ["romantic", "brain", "cooperative"],
  difficulty: "easy",
  supportedModes: ["async"],
  minPlayers: 2,
  accent: "from-violet-300 via-purple-300 to-pink-300",
  previewable: false,
  howToPlay: [
    "Start a level: you answer questions about yourself — honestly!",
    "Your answers are locked away. Your partner gets a notification.",
    "They guess what you answered, whenever suits them.",
    "When they submit, both of you see the reveal and your compatibility score.",
    "Write your own questions on the game page for a truly personal quiz.",
  ],
  seo: {
    title: "How Well Do You Know Me? — an online couples quiz",
    description:
      "A two-player couples quiz you can play asynchronously across time zones. Answer about yourself, let your partner guess, and reveal your compatibility score.",
    body: [
      "Long-distance relationships run on conversation, and this quiz is a gentle way to start new ones. You answer questions about yourself, your partner guesses, and the reveal shows exactly where you're perfectly in sync — and where you've got some explaining to do.",
      "It's built for different schedules: answer on your lunch break, and your partner can guess before bed in a completely different time zone. Answers stay hidden until both of you are done.",
      "Ten levels go from coffee-or-tea warm-ups to childhood memories, love languages, your shared story and future plans — and you can write your own questions anytime.",
    ],
  },
};
