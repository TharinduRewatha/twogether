/**
 * Content for the SEO landing pages. Each page targets one search intent with
 * genuinely different, useful copy (no keyword stuffing, no duplicates).
 */
export interface SeoPage {
  slug: string;
  title: string;
  metaTitle: string;
  description: string;
  h1: string;
  intro: string[];
  sections: Array<{ h2: string; p?: string[]; list?: string[] }>;
  /** game slugs to feature, in order */
  featured: string[];
  faq: Array<{ q: string; a: string }>;
  related: string[];
}

export const seoPages: SeoPage[] = [
  {
    slug: "couple-games",
    title: "Couple Games",
    metaTitle: "Couple Games — Free Online Games for Two Hearts",
    description: "Free online couple games you can play together on any device: co-op puzzles, a couples quiz, word games, memory matching and mazes — with chat and calls built in.",
    h1: "Couple games that bring you closer",
    intro: [
      "Couple games are games designed around two people who care about each other — not just two players. That means mechanics that reward communication, questions that start conversations, and modes that work whether you're on the same sofa or in different countries.",
      "Twogether collects five original couple games in one place, each with ten levels that get progressively harder. Your progress is saved after every move, so you can start a game together tonight and finish it tomorrow.",
    ],
    sections: [
      {
        h2: "What makes a good couple game?",
        list: [
          "It's fun for both of you, even if one of you rarely plays games.",
          "It gives you something to talk about while you play.",
          "It has both cooperative and competitive options.",
          "Sessions are short enough to fit into a weeknight.",
        ],
      },
      {
        h2: "Games for every kind of couple",
        p: [
          "Puzzle lovers usually start with Love Puzzle or Find My Heart. Couples who like to talk gravitate to How Well Do You Know Me?. If one of you is competitive, Love Hangman and Match My Heart duels are a hit — the same word or the same shuffle, and the higher score wins.",
        ],
      },
      {
        h2: "Progress you share",
        p: ["Every level you complete earns XP for you and for your couple. Keep a daily streak, unlock achievements like 'First Game Together' and 'Perfect Match', and climb the couples leaderboard if you're feeling bold."],
      },
    ],
    featured: ["love-puzzle", "know-me-quiz", "match-my-heart"],
    faq: [
      { q: "Do couple games cost anything?", a: "All Twogether games are free. Create an account so your progress is saved." },
      { q: "Can we play if we're in the same room?", a: "Of course — play side by side on two phones, or take turns on one device in solo mode." },
    ],
    related: ["online-games-for-couples", "games-to-play-with-your-partner", "romantic-games-online"],
  },
  {
    slug: "long-distance-couple-games",
    title: "Long-Distance Couple Games",
    metaTitle: "Long-Distance Couple Games — Play Together From Anywhere",
    description: "Games built for long-distance relationships: real-time co-op when you overlap, turn-based quizzes and duels when you don't, plus chat, calls and a shared radio.",
    h1: "Long-distance couple games that respect time zones",
    intro: [
      "Most multiplayer games assume you're online at the same time. Long-distance couples know that's not always possible — one of you is waking up while the other is falling asleep.",
      "Twogether is designed for that reality. Play live together in co-op mode when your schedules overlap, and switch to turn-based games when they don't. Everything is saved, and your partner gets a notification when it's their turn.",
    ],
    sections: [
      {
        h2: "When you're online together",
        p: [
          "Co-op Love Puzzle, Match My Heart and Find My Heart sync every move in real time. See your partner's pieces move, their cards flip and their character walk through the maze. Start a voice or video call from inside the game so you can talk without switching apps.",
        ],
      },
      {
        h2: "When you're not",
        list: [
          "How Well Do You Know Me?: answer now, your partner guesses later, reveal together.",
          "Duels: play the exact same level and compare scores whenever you both finish.",
          "Secret words: leave your partner a custom hangman puzzle to wake up to.",
          "Daily couple challenge: a small shared goal every day that keeps your streak alive.",
        ],
      },
      {
        h2: "Little things that make distance feel smaller",
        p: [
          "See when your partner is online and what they're playing. Leave a chat message they'll see next time they open the app. Tune into the same internet radio station and hear the same song at the same moment. And keep your favourite photos in Our Memories — then turn them into puzzles and card decks.",
        ],
      },
    ],
    featured: ["know-me-quiz", "love-puzzle", "find-my-heart"],
    faq: [
      { q: "What if our time zones barely overlap?", a: "Use the asynchronous games: the quiz, duels, secret words and the daily challenge all work without being online together." },
      { q: "Is the voice call private?", a: "Calls connect directly between your two browsers using WebRTC. Twogether only helps the two devices find each other." },
    ],
    related: ["games-to-play-with-your-partner", "free-games-for-couples", "two-player-games-for-couples"],
  },
  {
    slug: "online-games-for-couples",
    title: "Online Games for Couples",
    metaTitle: "Online Games for Couples — No Download, Any Device",
    description: "Browser-based games for couples that work on phones, tablets and computers. No downloads: sign up, invite your partner and play in minutes.",
    h1: "Online games for couples — right in your browser",
    intro: [
      "You shouldn't need matching consoles or a 20 GB download to play with your partner. Twogether runs in any modern browser, on iPhone, Android, tablet or laptop, and your account works across all of them.",
      "Start a puzzle on your laptop at lunch, continue it on your phone on the bus. Your partner can join from their own device in another city.",
    ],
    sections: [
      {
        h2: "Why browser games work so well for couples",
        list: [
          "Nothing to install — send your partner a link and you're playing.",
          "Works on whatever device each of you has.",
          "Cloud saves: progress follows you between devices.",
          "Touch-first controls for phones, keyboard shortcuts for desktop.",
        ],
      },
      {
        h2: "Five games, fifty levels",
        p: [
          "Love Puzzle (photo jigsaw), Love Hangman (word guessing), How Well Do You Know Me? (couples quiz), Match My Heart (memory cards) and Find My Heart (mazes with keys and teleporters). Each has ten levels with a real difficulty curve, a score, stars and XP.",
        ],
      },
    ],
    featured: ["love-puzzle", "love-hangman", "find-my-heart"],
    faq: [
      { q: "Which browsers are supported?", a: "Recent versions of Chrome, Safari, Edge and Firefox on desktop and mobile." },
      { q: "Do I need to keep the tab open?", a: "No. Every move is saved, so you can close the tab and resume later." },
    ],
    related: ["couple-games", "free-games-for-couples", "long-distance-couple-games"],
  },
  {
    slug: "two-player-games-for-couples",
    title: "Two-Player Games for Couples",
    metaTitle: "Two-Player Games for Couples — Co-op & Versus",
    description: "Two-player games designed for couples: cooperate on the same board in real time or compete on identical levels. Turn-taking memory cards, two-character mazes and more.",
    h1: "Two-player games made for couples",
    intro: [
      "A great two-player game makes the other person matter. In Twogether's games, your partner isn't just another player — they're the one holding the key you need, the one taking the next turn, or the one whose answers you're trying to guess.",
    ],
    sections: [
      {
        h2: "Cooperative: win together",
        list: [
          "Find My Heart: each of you controls a character; shared keys open gates for both; you win when you both reach the heart.",
          "Match My Heart: take turns flipping cards on one board; a miss passes the turn.",
          "Love Puzzle: both of you move pieces on the same jigsaw at the same time.",
          "Love Hangman: guess letters together on the same word.",
        ],
      },
      {
        h2: "Competitive: same level, best score wins",
        p: [
          "Send a duel and you'll both get the identical level — the same shuffle, the same maze — so the comparison is fair. Scores factor in moves, time and hints, and the winner earns bonus XP.",
        ],
      },
      { h2: "Turn-based: the quiz", p: ["How Well Do You Know Me? is a two-player game in the truest sense: one answers about themselves, the other guesses, and the reveal is shared."] },
    ],
    featured: ["find-my-heart", "match-my-heart", "know-me-quiz"],
    faq: [{ q: "Can three people play?", a: "Twogether is built specifically for couples, so each game session has one or two players." }],
    related: ["couple-games", "games-to-play-with-your-partner", "online-games-for-couples"],
  },
  {
    slug: "free-games-for-couples",
    title: "Free Games for Couples",
    metaTitle: "Free Games for Couples — 50 Levels, No Paywalls",
    description: "Completely free games for couples: five games, fifty levels, real-time multiplayer, chat, calls, achievements and leaderboards — no paywalls or pay-to-win.",
    h1: "Free games for couples, with nothing locked behind a paywall",
    intro: [
      "Every game, level and multiplayer feature on Twogether is free. There are no energy timers, no ads interrupting a puzzle, and no 'premium' levels. You unlock levels by playing them, not by paying.",
    ],
    sections: [
      {
        h2: "What's included",
        list: [
          "5 original couple games with 10 levels each.",
          "Real-time co-op and turn-based modes.",
          "Couple chat, voice and video calls.",
          "A shared internet radio player.",
          "Achievements, XP, streaks, daily and weekly challenges.",
          "Our Memories: a private photo space you can turn into puzzles and card decks.",
        ],
      },
      {
        h2: "Why do you need an account?",
        p: ["So we can save every move to the cloud, pair you with your partner securely, and keep your photos private to the two of you. We don't sell your data."],
      },
    ],
    featured: ["match-my-heart", "love-hangman", "love-puzzle"],
    faq: [{ q: "Will it always be free?", a: "The core games and couple features are free. If we ever add optional extras, the existing games will stay free." }],
    related: ["online-games-for-couples", "couple-games", "romantic-games-online"],
  },
  {
    slug: "games-to-play-with-your-partner",
    title: "Games to Play With Your Partner",
    metaTitle: "Games to Play With Your Partner Online — Girlfriend or Boyfriend",
    description: "Looking for games to play with your girlfriend, boyfriend or partner online? Pick by mood: chatty, competitive, cosy or brainy — all free and built for two.",
    h1: "Games to play with your partner online",
    intro: [
      "Whether you're looking for games to play with your girlfriend, your boyfriend or your partner, the best choice depends on the mood you're in. Here's how we'd pick from Twogether's games.",
    ],
    sections: [
      { h2: "If you want to talk", p: ["Play How Well Do You Know Me?. Write your own questions for an even more personal round — and be ready to defend your answers."] },
      { h2: "If you want to relax", p: ["Love Puzzle with one of your own photos is calm, slow and sweet. Put on the shared radio and chat while the picture comes together."] },
      { h2: "If you want to compete", p: ["Send a Match My Heart or Love Hangman duel. Same cards, same words — no excuses."] },
      { h2: "If you want a challenge", p: ["Co-op Find My Heart levels 8–10 combine keys, teleporters, thorns and a timer. You'll need to coordinate."] },
      {
        h2: "Tips for a great game night",
        list: ["Agree on a time and treat it like a date.", "Start a call from inside the game.", "Pick low-stakes rewards for the winner.", "Finish with the daily challenge to keep your streak."],
      },
    ],
    featured: ["know-me-quiz", "love-puzzle", "find-my-heart"],
    faq: [{ q: "My partner doesn't play games — where should we start?", a: "Match My Heart level 1 takes a minute and needs no explanation. Love Puzzle is another gentle start." }],
    related: ["two-player-games-for-couples", "long-distance-couple-games", "couple-games"],
  },
  {
    slug: "romantic-games-online",
    title: "Romantic Games Online",
    metaTitle: "Romantic Games Online — Sweet Games for Two",
    description: "Romantic online games for couples: rebuild your favourite photo, guess love-song titles, discover how well you know each other and find your way to the heart.",
    h1: "Romantic games online, for the two of you",
    intro: [
      "Romance is in the details: a photo from your first trip, a quiz question that makes your partner smile, a secret word only they would understand. Twogether's games are designed to leave room for those details.",
    ],
    sections: [
      { h2: "Make it personal", list: ["Turn your photos into puzzles and memory decks.", "Write custom quiz questions about your story.", "Send a secret word with a clue only your partner will get."] },
      { h2: "Romance, gamified (gently)", p: ["Love Hangman levels feature romantic movies, love songs, famous couples and the world's most romantic places. Find My Heart literally ends with the two of you meeting at a heart."] },
      { h2: "A ritual, not a chore", p: ["A daily couple challenge takes a few minutes and gives you a small shared win every day. Streaks and achievements like 'Perfect Match' celebrate the little milestones."] },
    ],
    featured: ["love-hangman", "love-puzzle", "know-me-quiz"],
    faq: [{ q: "Are the photos we upload public?", a: "Never. Photos in Our Memories are visible only to you and your partner." }],
    related: ["couple-games", "games-to-play-with-your-partner", "free-games-for-couples"],
  },
];

export function getSeoPage(slug: string) {
  return seoPages.find((p) => p.slug === slug);
}
