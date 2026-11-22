import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { GameLibrary } from "@/components/game/game-library";
import { JsonLd } from "@/components/marketing/json-ld";
import { listCategories, listPublishedGamesSafe } from "@/server/services/catalog";
import { DEFAULT_CATEGORIES } from "@/server/seed";
import { absoluteUrl } from "@/lib/site";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Game Library — Puzzle, Memory, Brain & Romantic Games for Couples",
  description: "Browse every Twogether game: co-op photo puzzles, love hangman, a couples quiz, memory matching and mazes. Filter by category and play mode.",
  alternates: { canonical: "/games" },
};

async function categoriesSafe() {
  try {
    if (!process.env.MONGODB_URI) throw new Error("no db");
    const c = await listCategories();
    return c.map((x) => ({ slug: x.slug, name: x.name }));
  } catch {
    return DEFAULT_CATEGORIES.map((c) => ({ slug: c.slug, name: c.name }));
  }
}

export default async function GamesPage() {
  const [games, categories] = await Promise.all([listPublishedGamesSafe(), categoriesSafe()]);
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Twogether game library",
          url: absoluteUrl("/games"),
          hasPart: games.map((g) => ({ "@type": "VideoGame", name: g.name, url: absoluteUrl(`/games/${g.slug}`) })),
        }}
      />
      <Breadcrumbs items={[{ name: "Games", href: "/games" }]} />
      <header className="mb-8 mt-6 max-w-2xl">
        <h1 className="font-display text-4xl font-semibold text-plum sm:text-5xl">Game library</h1>
        <p className="mt-3 text-lg text-plum/75">Every game has 10 levels, works on your phone, and can be played together — live or across time zones.</p>
      </header>
      <GameLibrary games={games} categories={categories} />
    </div>
  );
}
