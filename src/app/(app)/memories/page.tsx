import type { Metadata } from "next";
import { requirePageUser } from "@/lib/session";
import { getActivePair } from "@/server/services/couples";
import { MemoriesClient } from "@/components/app/memories-client";

export const metadata: Metadata = { title: "Our Memories" };

export default async function MemoriesPage() {
  const user = await requirePageUser("/memories");
  const pair = await getActivePair(user.id);
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="font-display text-3xl font-semibold text-plum">Our Memories 📸</h1>
      <p className="mb-6 mt-1 text-muted-foreground">Your private shared album — use it to build puzzles and memory decks.</p>
      <MemoriesClient me={user.id} paired={Boolean(pair)} />
    </div>
  );
}
