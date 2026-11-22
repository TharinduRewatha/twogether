"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { Search } from "lucide-react";
import { GameCard, type GameCardData } from "./game-card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/misc";
import { apiFetch } from "@/lib/api-client";
import { cn, MODE_LABELS } from "@/lib/utils";

type Progress = Record<string, { completedLevels: number[] }>;

export function GameLibrary({ games, categories }: { games: GameCardData[]; categories: Array<{ slug: string; name: string }> }) {
  const { status } = useSession();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [mode, setMode] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress>({});

  useEffect(() => {
    if (status !== "authenticated") return;
    apiFetch<{ progress: Progress }>("/api/progress")
      .then((d) => setProgress(d.progress))
      .catch(() => {});
  }, [status]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return games.filter(
      (g) =>
        (!cat || g.categories.includes(cat)) &&
        (!mode || g.modes.includes(mode)) &&
        (!term || `${g.name} ${g.tagline} ${g.description}`.toLowerCase().includes(term)),
    );
  }, [games, q, cat, mode]);

  const modes = [...new Set(games.flatMap((g) => g.modes))];
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative md:w-80">
          <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search games…" className="pl-10" aria-label="Search games" />
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto" role="group" aria-label="Filter by mode">
          {modes.map((m) => (
            <button key={m} onClick={() => setMode(mode === m ? null : m)} className={cn("shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold transition", mode === m ? "bg-plum text-white" : "bg-white/80 text-plum hover:bg-white")} aria-pressed={mode === m}>
              {MODE_LABELS[m]?.icon} {MODE_LABELS[m]?.label ?? m}
            </button>
          ))}
        </div>
      </div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by category">
        <button onClick={() => setCat(null)} className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition", !cat ? "bg-love text-white shadow" : "bg-white/80 text-plum")} aria-pressed={!cat}>
          All games
        </button>
        {categories.map((c) => (
          <button key={c.slug} onClick={() => setCat(cat === c.slug ? null : c.slug)} className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition", cat === c.slug ? "bg-love text-white shadow" : "bg-white/80 text-plum")} aria-pressed={cat === c.slug}>
            {c.name}
          </button>
        ))}
      </div>
      {filtered.length ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((g, i) => {
            const done = progress[g.slug]?.completedLevels.length;
            return <GameCard key={g.slug} game={g} priority={i < 3} percent={status === "authenticated" ? Math.round(((done ?? 0) / Math.max(1, g.totalLevels)) * 100) : undefined} />;
          })}
        </div>
      ) : (
        <EmptyState icon="🔍" title="No games match that">
          Try a different search or clear the filters.
        </EmptyState>
      )}
    </div>
  );
}
