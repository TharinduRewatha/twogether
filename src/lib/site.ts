export const site = {
  name: "Twogether",
  tagline: "Games for couples — together from anywhere",
  description:
    "Twogether is a free online gaming platform for couples and long-distance relationships: real-time co-op puzzles, word games, a couples quiz, memory matching and mazes — with chat, calls and shared progress.",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
  ogImage: "/og-image.png",
  creators: "Chamya + Rewatha",
  year: 2026,
};

export const absoluteUrl = (path = "/") => `${site.url}${path.startsWith("/") ? path : `/${path}`}`;

/** SEO landing pages (content lives in src/content/seo) */
export const SEO_PAGES = [
  { slug: "couple-games", label: "Couple Games" },
  { slug: "long-distance-couple-games", label: "Long-Distance Couple Games" },
  { slug: "online-games-for-couples", label: "Online Games for Couples" },
  { slug: "two-player-games-for-couples", label: "Two-Player Games for Couples" },
  { slug: "free-games-for-couples", label: "Free Games for Couples" },
  { slug: "games-to-play-with-your-partner", label: "Games to Play With Your Partner" },
  { slug: "romantic-games-online", label: "Romantic Games Online" },
] as const;
