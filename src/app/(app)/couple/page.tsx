import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { requirePageUser } from "@/lib/session";
import { getCoupleForUser, partnerIdOf } from "@/server/services/couples";
import { getCoupleStats, publicUser } from "@/server/services/stats";
import { liveStreak } from "@/server/services/xp";
import { InviteCard } from "@/components/dashboard/invite-card";
import { AutoJoin, CoupleSettings, LeaveCouple } from "@/components/app/couple-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Your couple" };

export default async function CouplePage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const user = await requirePageUser("/couple");
  const { welcome } = await searchParams;
  const couple = await getCoupleForUser(user.id);
  const partnerId = couple ? partnerIdOf(couple, user.id) : null;
  const paired = couple?.status === "active" && partnerId;
  const [me, partner, stats] = await Promise.all([publicUser(user.id), partnerId ? publicUser(partnerId) : null, getCoupleStats(user.id)]);

  if (!paired) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Suspense>
          <AutoJoin />
        </Suspense>
        <div>
          <h1 className="font-display text-3xl font-semibold text-plum">{welcome ? `Welcome, ${me?.name}! 🎉` : "Connect with your partner"}</h1>
          <p className="mt-1 text-muted-foreground">Share your code, or enter theirs. Once you&apos;re paired you can play together, chat, call and listen to music.</p>
        </div>
        <InviteCard inviteCode={couple?.inviteCode ?? null} />
        <p className="text-center text-sm text-muted-foreground">
          Just exploring? You can{" "}
          <Link href="/games" className="font-semibold text-primary">
            play solo
          </Link>{" "}
          anytime.
        </p>
      </div>
    );
  }

  const games = [...new Set(stats.perGame.map((p) => p.gameSlug))];
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="rounded-[2rem] bg-white/80 p-6 text-center shadow-sm">
        <div className="flex items-center justify-center gap-4">
          <Avatar name={me?.name} src={me?.avatar} size={72} />
          <span className="animate-[var(--animate-heartbeat)] text-4xl">💗</span>
          <Avatar name={partner?.name} src={partner?.avatar} size={72} online={partner?.online} />
        </div>
        <h1 className="mt-4 font-display text-3xl font-semibold text-plum">{couple!.coupleName || `${me?.name} & ${partner?.name}`}</h1>
        <p className="text-sm text-muted-foreground">
          Together on Twogether since {new Date(couple!.pairedAt ?? couple!.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
          {couple!.anniversary && ` · Anniversary ${new Date(couple!.anniversary).toLocaleDateString(undefined, { day: "numeric", month: "long" })}`}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Shared XP", couple!.sharedXP.toLocaleString()],
            ["Couple streak", `${liveStreak(couple!.currentStreak, couple!.lastStreakDay)} 🔥`],
            ["Longest streak", couple!.longestStreak],
            ["Games together", stats.together],
          ].map(([k, v]) => (
            <div key={String(k)} className="rounded-2xl bg-muted p-3">
              <p className="text-xs font-semibold text-muted-foreground">{k}</p>
              <p className="font-display text-2xl font-semibold text-plum">{v}</p>
            </div>
          ))}
        </div>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Couple statistics</CardTitle>
        </CardHeader>
        <CardContent>
          {games.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="py-2">Game</th>
                    <th>Player</th>
                    <th>Played</th>
                    <th>Completed</th>
                    <th>Best score</th>
                    <th>Avg ★</th>
                    <th>Minutes</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.perGame.map((p) => (
                    <tr key={`${p.gameSlug}-${p.playerId}`} className="border-t border-border">
                      <td className="py-2 font-semibold text-plum">{p.gameName}</td>
                      <td>{p.playerId === user.id ? "You" : partner?.name}</td>
                      <td>{p.played}</td>
                      <td>{p.completed}</td>
                      <td>{p.bestScore}</td>
                      <td>{p.avgStars}</td>
                      <td>{p.minutes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Play a few games and your stats will show up here.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Couple profile</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <CoupleSettings name={couple!.coupleName ?? ""} anniversary={couple!.anniversary ? new Date(couple!.anniversary).toISOString() : null} />
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <Button asChild variant="soft">
              <Link href="/couple/questions">✍️ Write custom quiz questions</Link>
            </Button>
            <LeaveCouple partnerName={partner?.name ?? "your partner"} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
