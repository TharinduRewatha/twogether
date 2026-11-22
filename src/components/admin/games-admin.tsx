"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowDown, ArrowUp, PackagePlus, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, Skeleton } from "@/components/ui/misc";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

interface AdminGame {
  slug: string;
  name: string;
  thumbnail: string;
  status: string;
  isActive: boolean;
  totalLevels: number;
  playCount: number;
  hasModule: boolean;
  enabledModes: string[];
}
interface Stats {
  users: number;
  couples: number;
  sessions: number;
  completed: number;
  active24h: number;
  newUsers7d: number;
  openReports: number;
}

export function GamesAdmin() {
  const [data, setData] = useState<{ games: AdminGame[]; available: Array<{ slug: string; name: string; levels: number }> } | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const load = useCallback(() => {
    apiFetch<typeof data>("/api/admin/games").then(setData).catch((e) => toast.error(e.message));
    apiFetch<Stats>("/api/admin/stats").then(setStats).catch(() => {});
  }, []);
  useEffect(load, [load]);

  const move = async (i: number, dir: -1 | 1) => {
    if (!data) return;
    const games = [...data.games];
    const j = i + dir;
    if (j < 0 || j >= games.length) return;
    [games[i], games[j]] = [games[j], games[i]];
    setData({ ...data, games });
    await apiFetch("/api/admin/reorder", { body: { slugs: games.map((g) => g.slug) } }).catch((e) => toast.error(e.message));
  };
  const setStatus = async (slug: string, status: string) => {
    try {
      await apiFetch(`/api/admin/games/${slug}`, { method: "PATCH", body: { status } });
      toast.success(`Game ${status}`);
      load();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const install = async (slug: string) => {
    try {
      await apiFetch("/api/admin/games", { body: { slug } });
      toast.success("Installed as a draft — review it, then publish");
      load();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
        {stats
          ? (
              [
                ["Users", stats.users],
                ["Couples", stats.couples],
                ["Active 24h", stats.active24h],
                ["New (7d)", stats.newUsers7d],
                ["Sessions", stats.sessions],
                ["Completed", stats.completed],
                ["Open reports", stats.openReports],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-white/85 p-3 shadow-sm">
                <p className="text-xs font-semibold text-muted-foreground">{k}</p>
                <p className="font-display text-2xl font-semibold text-plum">{v.toLocaleString()}</p>
              </div>
            ))
          : Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-16" />)}
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl font-semibold text-plum">Games (library order)</h2>
        {!data ? (
          <Skeleton className="h-64" />
        ) : (
          <ul className="space-y-2">
            {data.games.map((g, i) => (
              <li key={g.slug} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/85 p-3 shadow-sm">
                <div className="flex flex-col">
                  <button onClick={() => move(i, -1)} aria-label="Move up" className="text-muted-foreground hover:text-plum">
                    <ArrowUp className="size-4" />
                  </button>
                  <button onClick={() => move(i, 1)} aria-label="Move down" className="text-muted-foreground hover:text-plum">
                    <ArrowDown className="size-4" />
                  </button>
                </div>
                <div className="relative size-14 overflow-hidden rounded-xl bg-muted">{g.thumbnail && <Image src={g.thumbnail} alt="" fill className="object-cover" unoptimized />}</div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-plum">{g.name}</p>
                  <p className="text-xs text-muted-foreground">
                    /{g.slug} · {g.totalLevels} published levels · {g.playCount} plays · {g.enabledModes.join(", ")}
                  </p>
                </div>
                <Badge className={cn(g.status === "published" ? "bg-emerald-50 text-emerald-700" : g.status === "draft" ? "bg-amber-50 text-amber-700" : "bg-gray-100 text-gray-500")}>{g.status}</Badge>
                {!g.hasModule && <Badge className="bg-rose-50 text-rose-600">no code module</Badge>}
                <div className="flex gap-2">
                  {g.status !== "published" ? (
                    <Button size="sm" onClick={() => setStatus(g.slug, "published")} disabled={!g.hasModule}>
                      Publish
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setStatus(g.slug, "draft")}>
                      Unpublish
                    </Button>
                  )}
                  <Button asChild size="sm" variant="secondary">
                    <Link href={`/admin/games/${g.slug}`}>
                      <Pencil /> Edit
                    </Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-3xl bg-white/70 p-5">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-plum">
          <PackagePlus className="size-5" /> Add a new game
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          New mechanics need a code module (see <code>docs/ADDING_NEW_GAMES.md</code>). Registered modules that aren&apos;t in the database yet appear here — install one to create its metadata and starter levels as a private draft.
        </p>
        {data?.available.length ? (
          <ul className="mt-3 space-y-2">
            {data.available.map((a) => (
              <li key={a.slug} className="flex items-center justify-between rounded-2xl bg-white p-3">
                <span className="font-semibold text-plum">
                  {a.name} <span className="text-xs text-muted-foreground">({a.levels} levels)</span>
                </span>
                <Button size="sm" onClick={() => install(a.slug)}>
                  Install as draft
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm font-semibold text-emerald-700">All registered game modules are installed ✓</p>
        )}
      </section>
    </div>
  );
}
