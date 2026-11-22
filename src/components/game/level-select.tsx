"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { motion } from "framer-motion";
import { Lock, Play } from "lucide-react";
import { toast } from "sonner";
import type { GameClientModule } from "@/games/client-types";
import { loadGameClient } from "@/games/client-registry";
import { Button } from "@/components/ui/button";
import { Skeleton, Stars } from "@/components/ui/misc";
import { apiFetch } from "@/lib/api-client";
import { cn, DIFFICULTY_STYLES, MODE_LABELS } from "@/lib/utils";

interface LevelRow {
  levelNumber: number;
  title: string;
  difficulty: string;
  rewards: { xp: number };
  unlocked: boolean;
  completed: boolean;
  best: { score: number; stars: number } | null;
}

export function LevelSelect({ slug, modes, minPlayers, fallbackLevels }: { slug: string; modes: string[]; minPlayers: number; fallbackLevels: Array<{ levelNumber: number; title: string; difficulty: string }> }) {
  const { status } = useSession();
  const signedIn = status === "authenticated";
  const router = useRouter();
  const [levels, setLevels] = useState<LevelRow[] | null>(null);
  const [mode, setMode] = useState(modes[0] ?? "solo");
  const [mod, setMod] = useState<GameClientModule | null>(null);
  const [options, setOptions] = useState<Record<string, unknown>>({});
  const [starting, setStarting] = useState<number | null>(null);

  useEffect(() => {
    loadGameClient(slug).then((m) => {
      setMod(m);
      setOptions(m?.defaultOptions ?? {});
    });
  }, [slug]);

  const load = useCallback(() => {
    apiFetch<{ levels: LevelRow[] }>(`/api/games/${slug}/levels`)
      .then((d) => setLevels(d.levels))
      .catch(() => setLevels(fallbackLevels.map((l) => ({ ...l, rewards: { xp: 0 }, unlocked: l.levelNumber === 1, completed: false, best: null }))));
  }, [slug, fallbackLevels]);
  useEffect(() => {
    if (status !== "loading") load();
  }, [status, load]);

  const start = async (levelNumber: number) => {
    if (!signedIn) return router.push(`/signup?next=${encodeURIComponent(`/games/${slug}`)}`);
    setStarting(levelNumber);
    try {
      let challengeId: string | undefined;
      if (mode === "competitive") {
        const c = await apiFetch<{ challenge: { id: string } }>("/api/challenges", { body: { gameSlug: slug, levelNumber } });
        challengeId = c.challenge.id;
        toast.success("Duel sent — your partner will get the same level ⚔️");
      }
      const d = await apiFetch<{ session: { id: string } }>("/api/sessions", { body: { gameSlug: slug, levelNumber, mode, options, challengeId } });
      router.push(`/play/${d.session.id}`);
    } catch (e) {
      toast.error((e as Error).message);
      setStarting(null);
    }
  };

  const Setup = mod?.Setup;
  const done = levels?.filter((l) => l.completed).length ?? 0;
  return (
    <div className="space-y-6">
      {modes.length > 1 && (
        <div>
          <p className="mb-2 text-sm font-semibold text-plum">How do you want to play?</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup" aria-label="Game mode">
            {modes.map((m) => (
              <button
                key={m}
                role="radio"
                aria-checked={mode === m}
                onClick={() => setMode(m)}
                className={cn("rounded-2xl border bg-white/80 p-3 text-left transition", mode === m ? "border-transparent ring-2 ring-rose" : "border-border hover:border-rose/40")}
              >
                <span className="text-lg">{MODE_LABELS[m]?.icon}</span> <span className="font-semibold text-plum">{MODE_LABELS[m]?.label}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{MODE_LABELS[m]?.description}</span>
              </button>
            ))}
          </div>
          {(mode === "coop" || mode === "competitive" || minPlayers > 1) && signedIn && <p className="mt-2 text-xs text-muted-foreground">Needs a paired partner — set this up on the Couple page.</p>}
        </div>
      )}
      {Setup && <Setup value={options} onChange={setOptions} signedIn={signedIn} />}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-plum">Levels</p>
          {signedIn && levels && (
            <p className="text-xs font-semibold text-muted-foreground">
              {done}/{levels.length} completed
            </p>
          )}
        </div>
        {!levels ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {Array.from({ length: 10 }, (_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
        ) : (
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {levels.map((l, i) => (
              <motion.li key={l.levelNumber} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <button
                  disabled={!l.unlocked || starting !== null}
                  onClick={() => start(l.levelNumber)}
                  className={cn(
                    "group relative flex h-full w-full flex-col items-start gap-1 rounded-2xl border p-3 text-left transition",
                    l.unlocked ? "border-white bg-white/90 shadow-sm hover:-translate-y-0.5 hover:shadow-[var(--shadow-glow)]" : "cursor-not-allowed border-dashed border-border bg-white/40 opacity-70",
                    l.completed && "ring-1 ring-emerald-200",
                  )}
                  aria-label={`Level ${l.levelNumber}: ${l.title}${l.unlocked ? "" : " (locked)"}`}
                >
                  <span className="flex w-full items-center justify-between">
                    <span className="font-display text-2xl font-semibold text-plum">{l.levelNumber}</span>
                    {!l.unlocked ? <Lock className="size-4 text-muted-foreground" /> : starting === l.levelNumber ? <span className="size-4 animate-spin rounded-full border-2 border-rose border-t-transparent" /> : <Play className="size-4 text-primary opacity-0 transition group-hover:opacity-100" />}
                  </span>
                  <span className="line-clamp-1 text-xs font-semibold text-plum/80">{l.title}</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ring-1", DIFFICULTY_STYLES[l.difficulty])}>{l.difficulty}</span>
                  {l.best ? <Stars value={l.best.stars} size="text-sm" /> : <span className="h-5" />}
                </button>
              </motion.li>
            ))}
          </ol>
        )}
      </div>
      {!signedIn && status !== "loading" && (
        <div className="rounded-2xl bg-accent p-4 text-sm text-plum">
          <strong>Create a free account</strong> to save progress, unlock levels and play with your partner.{" "}
          <Button asChild size="sm" className="ml-2">
            <a href={`/signup?next=/games/${slug}`}>Sign up</a>
          </Button>
        </div>
      )}
    </div>
  );
}
