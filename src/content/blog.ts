/**
 * Blog articles. Content is structured (not raw HTML) so it renders safely and
 * consistently. To add a post, append an object — it automatically appears in
 * /blog, the sitemap and internal links.
 */
export interface BlogBlock {
  h2?: string;
  h3?: string;
  p?: string[];
  list?: string[];
  ordered?: string[];
  cta?: { href: string; label: string };
}

export interface BlogPost {
  slug: string;
  title: string;
  description: string;
  date: string;
  readingMinutes: number;
  tags: string[];
  emoji: string;
  body: BlogBlock[];
}

export const posts: BlogPost[] = [
  {
    slug: "online-games-for-long-distance-couples",
    title: "15 Fun Online Games for Long Distance Couples",
    description:
      "From real-time co-op puzzles to slow, turn-based quizzes: fifteen online games that actually work for long-distance couples, plus tips for making game night feel like a date.",
    date: "2026-11-10",
    readingMinutes: 9,
    tags: ["long distance", "games", "date ideas"],
    emoji: "🎮",
    body: [
      {
        p: [
          "When you live in different cities — or different continents — the hardest part isn't the big moments. It's the ordinary evenings, the ones where you'd normally just sit next to each other and do something together. Games are one of the easiest ways to get that feeling back.",
          "The trick is choosing games that suit your situation. Some couples overlap for an hour a day; others share almost no waking hours. So we've grouped these fifteen ideas by how much time you have together.",
        ],
      },
      { h2: "When you're both online at the same time" },
      {
        h3: "1. A co-op photo jigsaw",
        p: [
          "Turn a photo of the two of you into a puzzle and solve it on the same board, watching each other's pieces snap into place. It's calm, chatty and surprisingly romantic when the picture slowly reappears. Love Puzzle on Twogether does exactly this, from 4 to 64 pieces.",
        ],
      },
      {
        h3: "2. A two-player maze",
        p: [
          "Each of you controls your own character and has to reach the same heart. Shared keys open gates for both of you, so you'll naturally start giving directions — \"go left, I've got the key!\" — which is half the fun.",
        ],
      },
      {
        h3: "3. Memory matching, taking turns",
        p: ["Flip two cards; miss and it's your partner's turn. It rewards paying attention to each other's moves as much as your own. Bonus points if you use your own photos as the deck."],
      },
      { h3: "4. Word guessing", p: ["Classic hangman, but with movie titles, love songs and inside jokes. Take turns guessing letters on the same word and argue about whether 'E' was a wasted guess."] },
      { h3: "5. Online card and board games", p: ["Chess, Uno-style card games and digital board games all have browser versions. They're great when you want something familiar."] },
      { h3: "6. Watch-and-guess trivia", p: ["Put on a quiz show together and play along, keeping score in your chat. Low effort, lots of laughs."] },
      { h2: "When your schedules barely overlap" },
      {
        h3: "7. 'How well do you know me?' quizzes",
        p: [
          "One of you answers questions about yourself; the other guesses later. When both are done, you reveal the answers together. It's the perfect asynchronous game because the waiting is part of the fun.",
        ],
      },
      { h3: "8. Score duels", p: ["Play the exact same level — same shuffle, same maze — at different times and compare scores. Winner chooses the next movie night film."] },
      { h3: "9. Secret word challenges", p: ["Write a word or inside joke for your partner to guess, with a cheeky clue. It's a small surprise waiting for them when they wake up."] },
      { h3: "10. Daily challenges", p: ["A small daily game you both complete keeps a streak going and gives you something tiny but consistent to share every day."] },
      { h2: "When you want something slower" },
      { h3: "11. Shared drawing games", p: ["Online drawing-and-guessing games are chaotic and hilarious, especially if neither of you can draw."] },
      { h3: "12. Cooperative survival or farming games", p: ["If you both enjoy video games, cosy co-op titles give you a world to build over weeks."] },
      { h3: "13. Geography guessing", p: ["Drop into a random street view and guess where you are — a lovely way to 'travel' together and plan future trips."] },
      { h3: "14. Story-building", p: ["Take turns writing one sentence of a story each day. A month later, read it aloud on a call."] },
      { h3: "15. Bucket-list bingo", p: ["Make a bingo card of things you want to do when you're together again. Tick them off when you visit."] },
      { h2: "Making game night feel like a date" },
      {
        list: [
          "Schedule it. A recurring time turns a game into a ritual.",
          "Stay on a call. Voice makes a huge difference — Twogether has one-tap calling built in.",
          "Play the same music. Listening to the same radio station creates a shared atmosphere.",
          "Keep stakes playful: loser plans the next date, winner picks the dessert you'll eat together on video.",
        ],
      },
      { cta: { href: "/long-distance-couple-games", label: "See our long-distance couple games" } },
    ],
  },
  {
    slug: "best-games-to-play-with-your-partner-online",
    title: "Best Games to Play With Your Partner Online",
    description: "How to choose online games your partner will genuinely enjoy — whether they're a competitive gamer, a puzzle lover, or someone who 'doesn't really play games'.",
    date: "2026-11-05",
    readingMinutes: 7,
    tags: ["couple games", "advice"],
    emoji: "💑",
    body: [
      {
        p: [
          "The best game to play with your partner isn't the one with the highest review score. It's the one you'll both still want to play next week. That depends much more on your personalities than on graphics or genre.",
        ],
      },
      { h2: "Start with how you each like to play" },
      {
        list: [
          "The strategist loves planning and efficiency — try puzzles where moves are counted, like a co-op jigsaw with a move score or a maze with a shortest-path rating.",
          "The competitor wants to win — score duels and leaderboards are your friend, but keep a cooperative game in the mix so it doesn't become a rivalry.",
          "The talker plays for the conversation — quizzes about each other are perfect.",
          "The non-gamer wants simple controls and short sessions — memory matching and word games are easy to learn and quick to finish.",
        ],
      },
      { h2: "Mix cooperative and competitive" },
      {
        p: [
          "Couples who only compete can end up bickering; couples who only cooperate can get bored. A healthy rotation might be a co-op puzzle on weekdays and a weekend duel with silly stakes.",
          "On Twogether, every launch game supports at least two ways to play, so you can switch moods without learning a new game.",
        ],
      },
      { h2: "Prefer games that remember where you were" },
      {
        p: [
          "Real life interrupts. Someone's phone dies, a meeting runs long, a time zone gets in the way. Games that save every move and let you resume the exact same board remove a lot of friction from playing as a couple.",
        ],
      },
      { h2: "Our shortlist" },
      {
        ordered: [
          "Love Puzzle — the gentlest co-op game; ideal for talking while you play.",
          "Find My Heart — co-op mazes for couples who like a challenge and giving directions.",
          "How Well Do You Know Me? — the conversation starter.",
          "Match My Heart — quick, accessible and great with your own photos.",
          "Love Hangman — perfect for short breaks and secret-word surprises.",
        ],
      },
      { cta: { href: "/games", label: "Browse all Twogether games" } },
    ],
  },
  {
    slug: "how-to-stay-connected-in-a-long-distance-relationship",
    title: "How to Stay Connected in a Long Distance Relationship",
    description: "Practical, research-informed habits that help long-distance couples feel close: rituals, communication styles, shared experiences and planning your next reunion.",
    date: "2026-10-28",
    readingMinutes: 8,
    tags: ["long distance", "relationships"],
    emoji: "🌍",
    body: [
      {
        p: [
          "Long-distance relationships are more common than ever, and plenty of them thrive. Couples who feel close despite the miles tend to share a few habits: they communicate intentionally, they create rituals, and they keep building shared experiences instead of only reporting on separate lives.",
        ],
      },
      { h2: "1. Build small daily rituals" },
      {
        p: [
          "A good-morning message, a two-minute voice note on the commute, a daily mini-game you both finish. Rituals don't need to be long; they need to be reliable. Predictability is reassuring when you can't see each other.",
        ],
      },
      { h2: "2. Do things together, not just talk about them" },
      {
        p: [
          "Calls that only recap the day can start to feel like status meetings. Shared activities — cooking the same recipe on video, watching a film in sync, playing a co-op game — give you new memories that belong to both of you.",
        ],
      },
      { h2: "3. Learn how your partner feels loved" },
      {
        p: [
          "Some people feel most loved through words, others through time, small gifts, or acts of service. Long distance makes some of these harder, so get creative: a handwritten letter, a surprise food delivery, or simply undivided attention on a call.",
        ],
      },
      { h2: "4. Be honest about the hard days" },
      { p: ["Missing someone is normal. Saying 'today was a lonely day' is better than pretending to be fine and becoming distant. Agree on how you'd each like to be comforted."] },
      { h2: "5. Keep learning about each other" },
      {
        p: [
          "Couples quizzes sound silly, but they surface questions you'd never think to ask: a childhood memory, a dream trip, a food you secretly hate. The answers often lead to the best conversations of the week.",
        ],
      },
      { h2: "6. Always have a next date on the calendar" },
      { p: ["Knowing when you'll next see each other — even if it's months away — turns waiting into counting down. Plan things you'll do together and keep a shared list."] },
      { cta: { href: "/long-distance-couple-games", label: "Games made for long-distance couples" } },
    ],
  },
  {
    slug: "fun-things-to-do-together-when-far-apart",
    title: "Fun Things to Do Together When You're Far Apart",
    description: "Twenty-plus virtual date ideas for couples in different places — from co-op games and listening parties to cooking together and planning your reunion.",
    date: "2026-10-20",
    readingMinutes: 6,
    tags: ["date ideas", "long distance"],
    emoji: "✨",
    body: [
      { p: ["Being apart doesn't mean date night is cancelled. Here are ideas we love, grouped by mood. Mix and match — and steal liberally."] },
      { h2: "Cosy nights in" },
      {
        list: [
          "Solve a photo puzzle of your favourite trip together, in real time.",
          "Listen to the same radio station while you both cook the same recipe.",
          "Read the same short story and discuss it like a two-person book club.",
          "Have a 'show me your sky' call at sunset (or sunrise, depending on the time zone).",
        ],
      },
      { h2: "A little competition" },
      {
        list: [
          "Race through the same maze and compare times.",
          "Play a best-of-three duel; loser writes a love letter.",
          "Quiz each other with your own custom questions.",
          "Make the other person guess a secret word that describes your day.",
        ],
      },
      { h2: "Something sweet" },
      {
        list: [
          "Send a surprise snack delivery and eat 'together' on video.",
          "Record a playlist of songs that remind you of them.",
          "Write tomorrow-morning notes for them to find when they wake up.",
          "Build a shared photo album of moments you want to recreate.",
        ],
      },
      { h2: "Plan the future" },
      {
        list: [
          "Make a bucket list for your next visit.",
          "Virtually tour a city you'd like to visit together.",
          "Design your dream home on a shared doc — complete with pets.",
        ],
      },
      { cta: { href: "/signup", label: "Start a free couple account" } },
    ],
  },
  {
    slug: "why-playing-games-together-strengthens-relationships",
    title: "Why Playing Games Together Can Strengthen Relationships",
    description: "What play does for couples: shared novelty, teamwork, laughter and low-stakes conflict practice — and how to make game time good for your relationship.",
    date: "2026-10-12",
    readingMinutes: 6,
    tags: ["relationships", "science"],
    emoji: "💗",
    body: [
      {
        p: [
          "Play isn't just for kids. For couples, playing together is one of the easiest ways to share attention, laughter and a sense of 'us'. Relationship researchers have long noted that couples who do novel, engaging activities together tend to report higher satisfaction — and games are an accessible way to get that novelty, especially at a distance.",
        ],
      },
      { h2: "Shared novelty keeps things fresh" },
      { p: ["Every new level or quiz question is a small new experience you have together. Those shared 'firsts' give you inside jokes and memories that belong to both of you."] },
      { h2: "Teamwork builds trust" },
      {
        p: [
          "Cooperative games ask you to communicate clearly, divide tasks and support each other when one of you is stuck. Those are the same muscles you use when planning a move or handling a stressful week.",
        ],
      },
      { h2: "Low-stakes conflict is good practice" },
      {
        p: [
          "A friendly duel lets you practise losing gracefully and winning kindly. If game night ever gets heated, it's a gentle prompt to talk about how you both handle frustration — far easier than discovering it during a real disagreement.",
        ],
      },
      { h2: "Laughter is connection" },
      { p: ["A silly wrong guess, a wildly off quiz answer, a maze where you both walk into the same wall — laughing together is one of the fastest ways to feel close."] },
      { h2: "Making it healthy" },
      {
        list: [
          "Alternate cooperative and competitive games.",
          "Keep sessions short enough that they stay fun.",
          "Celebrate each other's wins — achievements and streaks help.",
          "Remember the point is time together, not the score.",
        ],
      },
      { cta: { href: "/couple-games", label: "Explore couple games" } },
    ],
  },
];

export function getPost(slug: string) {
  return posts.find((p) => p.slug === slug);
}
