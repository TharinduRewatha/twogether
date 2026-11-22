import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requirePageUser } from "@/lib/session";
import { getSessionDTO } from "@/server/services/sessions";
import { GamePlayer } from "@/components/game/game-player";
import { AppError } from "@/server/services/errors";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Playing" };

export default async function PlayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePageUser(`/play/${id}`);
  let session: Awaited<ReturnType<typeof getSessionDTO>> | null = null;
  try {
    session = await getSessionDTO(id, user.id);
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound();
    if (!(e instanceof AppError && (e.status === 403 || e.status === 400))) throw e;
  }
  if (session) return <GamePlayer initial={JSON.parse(JSON.stringify(session))} />;
  {
    {
      return (
        <div className="mx-auto max-w-md py-24 text-center">
          <div className="text-5xl">🔒</div>
          <h1 className="mt-3 font-display text-2xl font-semibold text-plum">This game belongs to someone else</h1>
          <Button asChild className="mt-6">
            <Link href="/dashboard">Back to my dashboard</Link>
          </Button>
        </div>
      );
    }
  }
}
