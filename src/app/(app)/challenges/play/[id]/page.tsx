import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePageUser } from "@/lib/session";
import { connectDB } from "@/lib/db";
import { Challenge } from "@/models";
import { startSession } from "@/server/services/sessions";
import { oid } from "@/server/services/errors";
import { Button } from "@/components/ui/button";

/** Starts (or resumes) the caller's session for a challenge, then opens it. */
export default async function PlayChallenge({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePageUser(`/challenges/play/${id}`);
  let target: string | null = null;
  let error: string | null = null;
  try {
    await connectDB();
    const ch = await Challenge.findById(oid(id)).lean();
    if (!ch) throw new Error("Challenge not found");
    const s = await startSession(user.id, { gameSlug: ch.gameSlug, levelNumber: ch.levelNumber, mode: "solo", challengeId: id });
    target = `/play/${s.id}`;
  } catch (e) {
    error = (e as Error).message;
  }
  if (target) redirect(target);
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <div className="text-5xl">💌</div>
      <h1 className="mt-3 font-display text-2xl font-semibold text-plum">Can&apos;t open this challenge</h1>
      <p className="mt-2 text-muted-foreground">{error}</p>
      <Button asChild className="mt-6">
        <Link href="/challenges">Back to challenges</Link>
      </Button>
    </div>
  );
}
