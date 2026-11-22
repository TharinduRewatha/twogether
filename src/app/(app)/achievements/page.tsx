import type { Metadata } from "next";
import { requirePageUser } from "@/lib/session";
import { listAchievementsFor, publicUser } from "@/server/services/stats";
import { getActivePair } from "@/server/services/couples";
import { Progress } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Achievements" };

const TIER: Record<string, string> = {
  bronze: "from-amber-100 to-orange-100",
  silver: "from-slate-100 to-indigo-100",
  gold: "from-yellow-100 to-amber-200",
  heart: "from-pink-100 to-violet-200",
};

export default async function AchievementsPage() {
  const user = await requirePageUser("/achievements");
  const [list, pair] = await Promise.all([listAchievementsFor(user.id), getActivePair(user.id)]);
  const partner = pair ? await publicUser(pair.partnerId) : null;
  const mine = list.filter((a) => a.unlockedAt).length;
  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold text-plum">Achievements 🏆</h1>
          <p className="mt-1 text-muted-foreground">Milestones you unlock by playing — alone and together.</p>
        </div>
        <div className="w-full max-w-xs">
          <p className="mb-1 text-sm font-semibold text-plum">
            {mine}/{list.length} unlocked
          </p>
          <Progress value={(mine / Math.max(1, list.length)) * 100} />
        </div>
      </div>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((a) => (
          <li key={a.id} className={cn("relative overflow-hidden rounded-3xl p-5 shadow-sm transition", a.unlockedAt ? `bg-gradient-to-br ${TIER[a.tier]}` : "bg-white/60 grayscale")}>
            <div className="flex items-start gap-4">
              <span className={cn("flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white text-3xl shadow-sm", !a.unlockedAt && "opacity-50")}>{a.icon}</span>
              <div>
                <h2 className="font-semibold text-plum">{a.name}</h2>
                <p className="text-sm text-plum/70">{a.description}</p>
                <p className="mt-2 text-xs font-semibold text-primary">+{a.rewardXP} XP · {a.tier}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className={cn("rounded-full px-2 py-0.5 font-semibold", a.unlockedAt ? "bg-white/80 text-emerald-700" : "bg-muted text-muted-foreground")}>
                You: {a.unlockedAt ? new Date(a.unlockedAt).toLocaleDateString() : "locked"}
              </span>
              {partner && (
                <span className={cn("rounded-full px-2 py-0.5 font-semibold", a.partnerUnlockedAt ? "bg-white/80 text-violet-700" : "bg-muted text-muted-foreground")}>
                  {partner.name}: {a.partnerUnlockedAt ? new Date(a.partnerUnlockedAt).toLocaleDateString() : "locked"}
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
