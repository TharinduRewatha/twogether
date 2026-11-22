"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Swords, Type } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState, Skeleton, Stars } from "@/components/ui/misc";
import { apiFetch } from "@/lib/api-client";
import { cn, timeAgo } from "@/lib/utils";

interface Challenge {
  id: string;
  type: "duel" | "daily" | "custom-word";
  gameSlug: string;
  gameName: string;
  levelNumber: number;
  status: string;
  message: string;
  customCategory: string | null;
  isCreator: boolean;
  canPlay: boolean;
  results: Array<{ userId: string; score: number; stars: number; timeMs: number }>;
  winnerId: string | null;
  expiresAt: string;
  createdAt: string;
}

export function ChallengesClient({ me, partner, games }: { me: string; partner: { id: string; name: string } | null; games: Array<{ slug: string; name: string; totalLevels: number; modes: string[] }> }) {
  const [list, setList] = useState<Challenge[] | null>(null);
  const router = useRouter();
  const duelGames = games.filter((g) => g.modes.includes("competitive"));
  const [game, setGame] = useState(duelGames[0]?.slug ?? "");
  const [level, setLevel] = useState(1);
  const [message, setMessage] = useState("");
  const [word, setWord] = useState({ answer: "", hint: "", category: "Just for you" });
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<{ challenges: Challenge[] }>("/api/challenges")
      .then((d) => setList(d.challenges))
      .catch(() => setList([]));
  }, []);
  useEffect(load, [load]);

  const sendDuel = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("duel");
    try {
      const d = await apiFetch<{ challenge: Challenge }>("/api/challenges", { body: { gameSlug: game, levelNumber: level, message: message || undefined } });
      toast.success("Duel sent! Now it's your turn to set a score ⚔️");
      router.push(`/challenges/play/${d.challenge.id}`);
    } catch (err) {
      toast.error((err as Error).message);
      setBusy(null);
    }
  };
  const sendWord = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("word");
    try {
      await apiFetch("/api/challenges/custom-word", { body: word });
      toast.success("Secret word sent 💌");
      setWord({ answer: "", hint: "", category: "Just for you" });
      load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const decline = async (id: string) => {
    try {
      await apiFetch(`/api/challenges/${id}/decline`, { body: {} });
      load();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const maxLevel = games.find((g) => g.slug === game)?.totalLevels ?? 10;
  const nameOf = (id: string) => (id === me ? "You" : partner?.name ?? "Partner");

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <div className="space-y-6">
        {!partner && (
          <EmptyState icon="💞" title="Challenges need a partner" action={<Button asChild><Link href="/couple">Invite your partner</Link></Button>}>
            Pair your accounts to send duels and secret words.
          </EmptyState>
        )}
        {partner && (
          <>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Swords className="size-5 text-primary" /> Send a duel
                </CardTitle>
                <CardDescription>You both get the exact same level. Highest score wins +30 XP.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={sendDuel} className="space-y-3">
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <div className="space-y-1">
                      <Label htmlFor="duel-game">Game</Label>
                      <Select id="duel-game" value={game} onChange={(e) => (setGame(e.target.value), setLevel(1))}>
                        {duelGames.map((g) => (
                          <option key={g.slug} value={g.slug}>
                            {g.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="duel-level">Level</Label>
                      <Select id="duel-level" value={level} onChange={(e) => setLevel(Number(e.target.value))} className="w-24">
                        {Array.from({ length: maxLevel }, (_, i) => (
                          <option key={i + 1} value={i + 1}>
                            {i + 1}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                  <Input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Add some trash talk (optional) 😏" maxLength={200} />
                  <Button type="submit" className="w-full" loading={busy === "duel"} disabled={!game}>
                    Challenge {partner.name}
                  </Button>
                </form>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Type className="size-5 text-primary" /> Secret word for {partner.name}
                </CardTitle>
                <CardDescription>A custom Love Hangman puzzle — an inside joke, a place, a pet name…</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={sendWord} className="space-y-3">
                  <Input value={word.answer} onChange={(e) => setWord({ ...word, answer: e.target.value.toUpperCase() })} placeholder="The secret word or phrase" maxLength={60} required className="font-mono uppercase" aria-label="Secret word" />
                  <Input value={word.hint} onChange={(e) => setWord({ ...word, hint: e.target.value })} placeholder="A clue to help them" maxLength={140} required aria-label="Clue" />
                  <Input value={word.category} onChange={(e) => setWord({ ...word, category: e.target.value })} placeholder="Category shown to them" maxLength={40} aria-label="Category" />
                  <Button type="submit" variant="secondary" className="w-full" loading={busy === "word"}>
                    Send secret word 💌
                  </Button>
                </form>
              </CardContent>
            </Card>
          </>
        )}
      </div>
      <div>
        <h2 className="mb-3 font-display text-xl font-semibold text-plum">Your challenges</h2>
        {!list ? (
          <div className="space-y-3">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        ) : list.length === 0 ? (
          <EmptyState icon="⚔️" title="No challenges yet">
            Send your first duel — winner picks the next date night movie.
          </EmptyState>
        ) : (
          <ul className="space-y-3">
            {list.map((c) => (
              <li key={c.id} className="rounded-3xl bg-white/85 p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-primary">{c.type === "custom-word" ? "Secret word" : "Duel"}</p>
                    <p className="font-semibold text-plum">
                      {c.gameName} {c.type === "duel" && `· Level ${c.levelNumber}`}
                      {c.customCategory && ` · ${c.customCategory}`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {c.isCreator ? "Sent by you" : `From ${partner?.name ?? "your partner"}`} · {timeAgo(c.createdAt)}
                    </p>
                    {c.message && <p className="mt-1 text-sm italic text-plum/80">&ldquo;{c.message}&rdquo;</p>}
                  </div>
                  <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold capitalize", c.status === "completed" ? "bg-emerald-50 text-emerald-700" : c.status === "declined" || c.status === "expired" ? "bg-gray-100 text-gray-500" : "bg-amber-50 text-amber-700")}>
                    {c.status}
                  </span>
                </div>
                {c.results.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {c.results.map((r) => (
                      <span key={r.userId} className={cn("rounded-2xl px-3 py-1.5 text-sm", c.winnerId === r.userId ? "bg-amber-100 font-bold text-amber-800" : "bg-muted text-plum")}>
                        {c.winnerId === r.userId && "👑 "}
                        {nameOf(r.userId)}: {r.score} <Stars value={r.stars} size="text-xs" />
                      </span>
                    ))}
                  </div>
                )}
                {(c.canPlay || (!c.isCreator && ["pending", "active"].includes(c.status))) && (
                  <div className="mt-3 flex gap-2">
                    {c.canPlay && (
                      <Button asChild size="sm">
                        <Link href={`/challenges/play/${c.id}`}>{c.type === "custom-word" ? "Crack it" : "Play"}</Link>
                      </Button>
                    )}
                    {!c.isCreator && c.canPlay && (
                      <Button size="sm" variant="ghost" onClick={() => decline(c.id)}>
                        Not now
                      </Button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
