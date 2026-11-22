import type { Metadata } from "next";
import { requirePageUser } from "@/lib/session";
import { listPublishedGames } from "@/server/services/catalog";
import { LeaderboardClient } from "@/components/app/leaderboard-client";

export const metadata: Metadata = { title: "Leaderboard" };

export default async function LeaderboardPage() {
  await requirePageUser("/leaderboard");
  const games = await listPublishedGames();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-semibold text-plum">Leaderboard 🏆</h1>
      <p className="mb-6 mt-1 text-muted-foreground">Friendly competition between couples. You can hide yourself in Settings.</p>
      <LeaderboardClient games={games.map((g) => ({ slug: g.slug, name: g.name }))} />
    </div>
  );
}
