import type { Metadata } from "next";
import { requirePageUser } from "@/lib/session";
import { getActivePair } from "@/server/services/couples";
import { publicUser } from "@/server/services/stats";
import { listPublishedGames } from "@/server/services/catalog";
import { ChallengesClient } from "@/components/app/challenges-client";

export const metadata: Metadata = { title: "Challenges" };

export default async function ChallengesPage() {
  const user = await requirePageUser("/challenges");
  const pair = await getActivePair(user.id);
  const partner = pair ? await publicUser(pair.partnerId) : null;
  const games = await listPublishedGames();
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="font-display text-3xl font-semibold text-plum">Challenges</h1>
      <p className="mb-6 mt-1 text-muted-foreground">Duels, secret words and friendly rivalry.</p>
      <ChallengesClient me={user.id} partner={partner ? { id: partner.id, name: partner.name } : null} games={games.map((g) => ({ slug: g.slug, name: g.name, totalLevels: g.totalLevels, modes: g.modes }))} />
    </div>
  );
}
