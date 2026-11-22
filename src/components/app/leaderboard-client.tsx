"use client";

import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select } from "@/components/ui/input";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

interface Row {
  rank: number;
  name: string;
  xp: number;
  isMe: boolean;
  streak?: number;
  levels?: number;
}
interface Data {
  allTime: Row[];
  weekly: Row[];
  perGame: Row[];
}

function Table({ rows, extra }: { rows: Row[]; extra?: (r: Row) => React.ReactNode }) {
  if (!rows.length) return <EmptyState icon="🏁" title="No scores yet">Be the first on the board!</EmptyState>;
  return (
    <ol className="space-y-2">
      {rows.map((r) => (
        <li key={`${r.rank}-${r.name}`} className={cn("flex items-center gap-3 rounded-2xl bg-white/85 px-4 py-3 shadow-sm", r.isMe && "ring-2 ring-rose")}>
          <span className={cn("w-8 text-center font-display text-xl font-semibold", r.rank <= 3 ? "text-amber-500" : "text-muted-foreground")}>{r.rank <= 3 ? ["🥇", "🥈", "🥉"][r.rank - 1] : r.rank}</span>
          <span className="flex-1 truncate font-semibold text-plum">
            {r.name} {r.isMe && <span className="text-xs text-primary">(you)</span>}
          </span>
          {extra?.(r)}
          <span className="font-bold text-plum">{r.xp.toLocaleString()} XP</span>
        </li>
      ))}
    </ol>
  );
}

export function LeaderboardClient({ games }: { games: Array<{ slug: string; name: string }> }) {
  const [data, setData] = useState<Data | null>(null);
  const [game, setGame] = useState(games[0]?.slug ?? "");
  useEffect(() => {
    apiFetch<Data>(`/api/leaderboard?game=${encodeURIComponent(game)}`)
      .then(setData)
      .catch(() => setData({ allTime: [], weekly: [], perGame: [] }));
  }, [game]);
  if (!data) return <Skeleton className="h-64" />;
  return (
    <Tabs defaultValue="all">
      <TabsList>
        <TabsTrigger value="all">Couples · all time</TabsTrigger>
        <TabsTrigger value="week">Couples · this week</TabsTrigger>
        <TabsTrigger value="game">By game</TabsTrigger>
      </TabsList>
      <TabsContent value="all" className="mt-5">
        <Table rows={data.allTime} extra={(r) => (r.streak ? <span className="text-xs text-orange-500">{r.streak}🔥</span> : null)} />
      </TabsContent>
      <TabsContent value="week" className="mt-5">
        <Table rows={data.weekly} />
      </TabsContent>
      <TabsContent value="game" className="mt-5 space-y-4">
        <Select value={game} onChange={(e) => setGame(e.target.value)} className="max-w-xs" aria-label="Game">
          {games.map((g) => (
            <option key={g.slug} value={g.slug}>
              {g.name}
            </option>
          ))}
        </Select>
        <Table rows={data.perGame} extra={(r) => <span className="text-xs text-muted-foreground">{r.levels} levels</span>} />
      </TabsContent>
    </Tabs>
  );
}
