import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { ArrowRight, Flame, Gamepad2, Layers, Sparkles, Star, Swords, Trophy } from "lucide-react";
import { requirePageUser } from "@/lib/session";
import { getDashboard } from "@/server/services/stats";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, EmptyState, Progress } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { InviteCard } from "@/components/dashboard/invite-card";
import { levelFromXp } from "@/models/user";
import { MODE_LABELS, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

function Stat({ icon: Icon, label, value, accent }: { icon: typeof Flame; label: string; value: string | number; accent: string }) {
  return (
    <div className="flex items-center gap-3 rounded-3xl bg-white/80 p-4 shadow-sm">
      <span className={`flex size-11 items-center justify-center rounded-2xl ${accent}`}>
        <Icon className="size-5" />
      </span>
      <div>
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        <p className="font-display text-2xl font-semibold text-plum">{value}</p>
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const user = await requirePageUser("/dashboard");
  const d = await getDashboard(user.id);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const lvl = levelFromXp(d.me?.xp ?? 0);
  const paired = d.couple?.status === "active" && d.partner;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* welcome */}
      <section className="relative overflow-hidden rounded-[2rem] bg-love p-6 text-white shadow-[var(--shadow-glow)] sm:p-8">
        <div className="absolute -right-10 -top-10 size-48 rounded-full bg-white/10" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-white/80">{greeting},</p>
            <h1 className="font-display text-3xl font-semibold sm:text-4xl">{d.me?.name} 💞</h1>
            <p className="mt-1 text-white/85">{paired ? `You and ${d.partner!.name} are ${d.couple!.streak ? `on a ${d.couple!.streak}-day streak 🔥` : "ready for today's game"}` : "Invite your partner to unlock co-op, chat and calls."}</p>
            <div className="mt-4 max-w-xs">
              <div className="mb-1 flex justify-between text-xs font-semibold text-white/80">
                <span>Player level {lvl.level}</span>
                <span>
                  {lvl.into}/{lvl.next} XP
                </span>
              </div>
              <Progress value={(lvl.into / lvl.next) * 100} className="bg-white/25" barClassName="bg-white" />
            </div>
          </div>
          {paired && (
            <div className="flex items-center gap-3 rounded-3xl bg-white/15 p-3 backdrop-blur">
              <Avatar name={d.me?.name} src={d.me?.avatar} size={48} />
              <span className="text-2xl">💗</span>
              <Avatar name={d.partner!.name} src={d.partner!.avatar} size={48} online={d.partner!.online} />
              <div className="pr-2 text-sm">
                <p className="font-semibold">{d.couple!.name || `${d.me?.name} & ${d.partner!.name}`}</p>
                <p className="text-white/80">{d.partner!.online ? "Partner online" : "Partner offline"}</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {!paired && <InviteCard inviteCode={d.couple?.inviteCode ?? null} compact />}

      {/* stats */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Stats">
        <Stat icon={Gamepad2} label="Games played" value={d.totals.gamesPlayed} accent="bg-accent text-primary" />
        <Stat icon={Layers} label="Levels completed" value={d.totals.levelsCompleted} accent="bg-secondary text-secondary-foreground" />
        <Stat icon={Sparkles} label={paired ? "Shared XP" : "Your XP"} value={(d.couple?.sharedXP ?? d.me?.xp ?? 0).toLocaleString()} accent="bg-amber-50 text-amber-600" />
        <Stat icon={Flame} label={paired ? "Couple streak" : "Day streak"} value={`${paired ? d.couple!.streak : d.me?.streak ?? 0} 🔥`} accent="bg-orange-50 text-orange-500" />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          {/* daily challenge */}
          {d.daily && (
            <Card className="overflow-hidden">
              <div className="flex flex-col sm:flex-row">
                {d.daily.thumbnail && (
                  <div className="relative h-36 sm:h-auto sm:w-48">
                    <Image src={d.daily.thumbnail} alt="" fill className="object-cover" unoptimized />
                  </div>
                )}
                <div className="flex-1 p-5">
                  <p className="text-xs font-bold uppercase tracking-widest text-primary">Daily couple challenge</p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-plum">
                    {d.daily.gameName} · Level {d.daily.levelNumber}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {paired ? "Both of you play the same level today. Finish together for +50 XP each." : "Play today's level for +50 bonus XP."}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    {d.daily.results.map((r) => (
                      <span key={r.userId} className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                        {r.userId === user.id ? "You" : d.partner?.name}: {r.score} pts ✓
                      </span>
                    ))}
                  </div>
                  {d.daily.canPlay ? (
                    <Button asChild className="mt-4" size="sm">
                      <Link href={`/challenges/play/${d.daily.id}`}>
                        Play today&apos;s challenge <ArrowRight />
                      </Link>
                    </Button>
                  ) : (
                    <p className="mt-4 text-sm font-semibold text-emerald-600">{d.daily.status === "completed" ? "Completed today — see you tomorrow! 💝" : "You've played — waiting on your partner 💌"}</p>
                  )}
                </div>
              </div>
            </Card>
          )}

          {/* in progress */}
          <Card>
            <CardHeader>
              <CardTitle>Games in progress</CardTitle>
              <CardDescription>Pick up exactly where you left off.</CardDescription>
            </CardHeader>
            <CardContent>
              {d.inProgress.length ? (
                <ul className="space-y-2">
                  {d.inProgress.map((s) => (
                    <li key={s.id}>
                      <Link href={`/play/${s.id}`} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm transition hover:shadow-md">
                        <div className="relative size-12 shrink-0 overflow-hidden rounded-xl">{s.thumbnail && <Image src={s.thumbnail} alt="" fill className="object-cover" unoptimized />}</div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-plum">
                            {s.gameName} · Level {s.levelNumber}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {MODE_LABELS[s.mode]?.icon} {MODE_LABELS[s.mode]?.label} · {timeAgo(s.lastPlayedAt)}
                            {s.myTurn === true && <span className="ml-1 font-bold text-primary">· Your turn!</span>}
                            {s.myTurn === false && <span className="ml-1">· Partner&apos;s turn</span>}
                          </p>
                          <Progress value={s.progress * 100} className="mt-1.5 h-1.5" />
                        </div>
                        <ArrowRight className="size-4 text-muted-foreground" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon="🎲" title="Nothing in progress" action={<Button asChild size="sm"><Link href="/games">Start a game</Link></Button>}>
                  Start a game and it&apos;ll appear here — saved after every move.
                </EmptyState>
              )}
            </CardContent>
          </Card>

          {/* progress per game */}
          <Card>
            <CardHeader>
              <CardTitle>Your progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {d.gameProgress.map((g) => (
                <Link key={g.slug} href={`/games/${g.slug}`} className="block">
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-semibold text-plum">{g.name}</span>
                    <span className="text-muted-foreground">
                      {g.completed}/{g.totalLevels} levels
                    </span>
                  </div>
                  <Progress value={g.percent} />
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {/* weekly */}
          {d.weekly && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="size-5 text-amber-500" /> Weekly challenge
                </CardTitle>
                <CardDescription>{d.weekly.title}</CardDescription>
              </CardHeader>
              <CardContent>
                <Progress value={(d.weekly.count / d.weekly.goal) * 100} barClassName="bg-gradient-to-r from-amber-300 to-rose" />
                <p className="mt-2 text-sm text-muted-foreground">
                  {d.weekly.claimed ? `Done! +${d.weekly.rewardXP} XP each 🎉` : `${d.weekly.count}/${d.weekly.goal} levels · +${d.weekly.rewardXP} XP each`}
                </p>
              </CardContent>
            </Card>
          )}

          {/* recommended */}
          <Card>
            <CardHeader>
              <CardTitle>Recommended for you</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {d.recommended.map((g) => (
                <Link key={g.slug} href={`/games/${g.slug}`} className="flex items-center gap-3 rounded-2xl p-2 transition hover:bg-white">
                  <div className="relative size-12 shrink-0 overflow-hidden rounded-xl">
                    <Image src={g.thumbnail} alt="" fill className="object-cover" unoptimized />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-plum">{g.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{g.tagline}</p>
                  </div>
                </Link>
              ))}
              {paired && (
                <Button asChild variant="soft" size="sm" className="mt-2 w-full">
                  <Link href="/challenges">
                    <Swords /> Challenge {d.partner!.name}
                  </Link>
                </Button>
              )}
            </CardContent>
          </Card>

          {/* achievements */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Star className="size-5 text-amber-400" /> Recent achievements
              </CardTitle>
            </CardHeader>
            <CardContent>
              {d.achievements.length ? (
                <ul className="space-y-2">
                  {d.achievements.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 text-sm">
                      <span className="text-2xl">{a.icon}</span>
                      <span className="flex-1 font-semibold text-plum">{a.name}</span>
                      <span className="text-xs text-muted-foreground">{a.userId === user.id ? "You" : d.partner?.name}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Complete your first level to earn &ldquo;First Steps&rdquo; 👣</p>
              )}
              <Link href="/achievements" className="mt-3 inline-block text-sm font-semibold text-primary">
                All achievements →
              </Link>
            </CardContent>
          </Card>

          {/* activity */}
          <Card>
            <CardHeader>
              <CardTitle>Activity</CardTitle>
            </CardHeader>
            <CardContent>
              {d.activity.length ? (
                <ul className="space-y-3">
                  {d.activity.map((a) => (
                    <li key={a.id} className="flex gap-3 text-sm">
                      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-love" />
                      <div>
                        <p className="text-plum">{a.message}</p>
                        <p className="text-xs text-muted-foreground">{timeAgo(a.createdAt)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Your shared story starts with the first game ✨</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
