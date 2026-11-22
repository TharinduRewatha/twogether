import Link from "next/link";
import type { Metadata } from "next";
import { requirePageUser } from "@/lib/session";
import { getActivePair } from "@/server/services/couples";
import { publicUser } from "@/server/services/stats";
import { QuestionsClient } from "@/components/app/questions-client";
import { EmptyState } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Custom quiz questions" };

export default async function QuestionsPage() {
  const user = await requirePageUser("/couple/questions");
  const pair = await getActivePair(user.id);
  const partner = pair ? await publicUser(pair.partnerId) : null;
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="font-display text-3xl font-semibold text-plum">Custom quiz questions</h1>
      <p className="mb-6 mt-1 text-muted-foreground">Make &ldquo;How Well Do You Know Me?&rdquo; truly yours. Only the two of you can see these.</p>
      {partner ? (
        <QuestionsClient me={user.id} partnerName={partner.name} />
      ) : (
        <EmptyState icon="💞" title="Pair with your partner first" action={<Button asChild><Link href="/couple">Invite partner</Link></Button>} />
      )}
    </div>
  );
}
