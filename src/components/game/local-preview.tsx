"use client";

/**
 * Guest "playable preview": runs a game's engine entirely in the browser for
 * level 1 — no account, no persistence. Same Board component as the real game.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import type { GameEngine } from "@/games/core/types";
import type { GameClientModule } from "@/games/client-types";
import type { SessionDTO } from "@/server/services/sessions";
import { loadGameClient } from "@/games/client-registry";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";
import { Celebration } from "./celebration";
import { play } from "@/lib/sfx";

export function LocalPreview({ slug, config }: { slug: string; config: unknown }) {
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const [mod, setMod] = useState<GameClientModule | null>(null);
  const [state, setState] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);

  const fresh = useCallback(
    (e: GameEngine, round: number) =>
      e.createInitialState({ seed: `preview-${round}`, mode: "solo", players: ["guest"], level: { levelNumber: 1, config: e.configSchema.parse(config) }, options: e.optionsSchema.parse({}) }),
    [config],
  );
  const round = useRef(1);

  useEffect(() => {
    loadGameClient(slug).then((m) => {
      setMod(m);
      const e = m?.engine ?? null;
      setEngine(e);
      if (e) setState(fresh(e, round.current));
    });
  }, [slug, fresh]);

  const status = engine && state ? engine.getStatus(state) : null;
  const session = useMemo(
    () =>
      ({
        id: "preview",
        gameSlug: slug,
        levelNumber: 1,
        mode: "solo",
        status: status?.status ?? "active",
        players: [{ id: "guest", name: "You", avatar: null }],
        myIndex: 0,
        turn: null,
        progress: status?.progress ?? 0,
        version: 0,
        timing: { activeMs: 0, firstActionAt: null, lastActionAt: null, wallClock: false, idleCapMs: 30000, serverNow: new Date().toISOString() },
      }) as unknown as SessionDTO,
    [slug, status?.status, status?.progress],
  );

  useEffect(() => {
    if (status?.status === "completed") play("win");
  }, [status?.status]);

  if (!engine || !mod || !state) return <Skeleton className="aspect-square w-full" />;
  const Board = mod.Board;
  const send = (action: unknown) => {
    try {
      const a = engine.actionSchema.parse(action);
      setState((s: unknown) => engine.applyAction(s, a, { playerId: "guest", index: 0 }, { now: Date.now(), elapsedMs: 0 }));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
      play("error");
    }
  };
  return (
    <div className="relative">
      <Board view={engine.getPlayerView(state, 0)} session={session} send={send} isMyTurn partnerCursor={null} sendCursor={() => {}} sfx={play} preview />
      {error && <p className="mt-2 text-center text-sm font-semibold text-danger">{error}</p>}
      <AnimatePresence>
        {status?.status !== "active" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-3xl bg-white/85 p-6 text-center backdrop-blur">
            {status?.status === "completed" && <Celebration count={24} />}
            <p className="text-4xl">{status?.status === "completed" ? "🎉" : "💔"}</p>
            <p className="font-display text-xl font-semibold text-plum">{status?.status === "completed" ? "You did it!" : "Out of hearts!"}</p>
            <p className="max-w-xs text-sm text-muted-foreground">Create a free account to unlock all 10 levels, save progress and play with your partner.</p>
            <div className="flex gap-2">
              <Button asChild>
                <Link href="/signup">Play the full game</Link>
              </Button>
              <Button variant="outline" onClick={() => setState(fresh(engine, ++round.current))}>
                Play again
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
