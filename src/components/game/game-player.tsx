"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Flag, MoreVertical, RotateCcw, Swords, Volume2, VolumeX, Wifi, WifiOff } from "lucide-react";
import { toast } from "sonner";
import type { SessionDTO } from "@/server/services/sessions";
import type { GameClientModule } from "@/games/client-types";
import { loadGameClient } from "@/games/client-registry";
import { useGameSession } from "@/hooks/use-game-session";
import { useMuted } from "@/hooks/use-muted";
import { useServerClock } from "@/hooks/use-server-clock";
import { useRealtime } from "@/components/providers/realtime-provider";
import { Button } from "@/components/ui/button";
import { Avatar, Badge, Skeleton, Stars } from "@/components/ui/misc";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown";
import { Celebration } from "./celebration";
import { apiFetch } from "@/lib/api-client";
import { play } from "@/lib/sfx";
import { formatMs, MODE_LABELS } from "@/lib/utils";

function useElapsed(timing: SessionDTO["timing"], active: boolean) {
  const serverNow = useServerClock(timing.serverNow, active);
  if (timing.wallClock) return timing.firstActionAt ? serverNow - new Date(timing.firstActionAt).getTime() : 0;
  const gap = timing.lastActionAt && active ? Math.min(serverNow - new Date(timing.lastActionAt).getTime(), timing.idleCapMs) : 0;
  return timing.activeMs + Math.max(0, gap);
}

export function GamePlayer({ initial }: { initial: SessionDTO }) {
  const [mod, setMod] = useState<GameClientModule | null>(null);
  useEffect(() => {
    loadGameClient(initial.gameSlug).then(setMod);
  }, [initial.gameSlug]);
  const { server, view, send, partnerHere, partnerCursor, sendCursor, connected, lastError } = useGameSession(initial, mod);
  const { setActivity } = useRealtime();
  const [muted, setMuted] = useMuted();
  const router = useRouter();
  const elapsed = useElapsed(server.timing, server.status === "active" && Boolean(server.timing.lastActionAt));
  const isMyTurn = server.turn === null || server.turn === undefined || server.turn === server.myIndex;
  const partners = server.players.filter((_, i) => i !== server.myIndex);

  useEffect(() => {
    setActivity({ gameSlug: server.gameSlug, sessionId: server.id, label: `${server.gameName} · Level ${server.levelNumber}` });
    return () => setActivity(null);
  }, [server.gameSlug, server.id, server.gameName, server.levelNumber, setActivity]);

  useEffect(() => {
    if (server.status === "completed") play("win");
    if (server.status === "failed") play("lose");
  }, [server.status]);

  const board = useMemo(() => {
    if (!mod) return <Skeleton className="mx-auto aspect-square w-full max-w-lg" />;
    const B = mod.Board;
    return <B view={view} session={server} send={send} isMyTurn={isMyTurn} partnerCursor={partnerCursor} sendCursor={sendCursor} sfx={play} />;
  }, [mod, view, server, send, isMyTurn, partnerCursor, sendCursor]);

  const restart = async () => {
    try {
      const d = await apiFetch<{ session: SessionDTO }>("/api/sessions", { body: { gameSlug: server.gameSlug, levelNumber: server.levelNumber, mode: server.mode === "competitive" && server.challengeId ? "solo" : server.mode, fresh: true } });
      router.replace(`/play/${d.session.id}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const quit = async () => {
    try {
      await apiFetch(`/api/sessions/${server.id}`, { method: "DELETE" });
      router.push(`/games/${server.gameSlug}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col">
      <header className="glass sticky top-0 z-30 border-b border-white/70 px-3 py-2 sm:px-5">
        <div className="mx-auto flex max-w-5xl items-center gap-2">
          <Button asChild variant="ghost" size="icon" aria-label="Back to levels">
            <Link href={`/games/${server.gameSlug}`}>
              <ArrowLeft />
            </Link>
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-base font-semibold text-plum sm:text-lg">{server.gameName}</h1>
            <p className="truncate text-xs text-muted-foreground">
              Level {server.levelNumber} · {server.levelTitle}
            </p>
          </div>
          <Badge className="hidden sm:inline-flex">
            {MODE_LABELS[server.mode]?.icon} {MODE_LABELS[server.mode]?.label}
          </Badge>
          {server.gameSlug !== "know-me-quiz" && <span className="rounded-full bg-white/80 px-3 py-1 font-mono text-sm font-bold text-plum tabular-nums">{formatMs(elapsed)}</span>}
          {partners.map((p) => (
            <span key={p.id} title={partnerHere ? `${p.name} is here` : `${p.name} isn't on this screen`}>
              <Avatar name={p.name} src={p.avatar} size={32} online={partnerHere} />
            </span>
          ))}
          <span title={connected ? "Live" : "Offline — moves are still saved"} className={connected ? "text-success" : "text-muted-foreground"}>
            {connected ? <Wifi className="size-4" /> : <WifiOff className="size-4" />}
          </span>
          <Button variant="ghost" size="icon" onClick={() => setMuted(!muted)} aria-label={muted ? "Unmute sounds" : "Mute sounds"}>
            {muted ? <VolumeX /> : <Volume2 />}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Game menu">
                <MoreVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {!server.challengeId && (
                <DropdownMenuItem onSelect={restart}>
                  <RotateCcw className="size-4" /> Restart level
                </DropdownMenuItem>
              )}
              {!server.challengeId && (
                <DropdownMenuItem onSelect={quit}>
                  <Flag className="size-4" /> Quit game
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => router.push("/dashboard")}>Save & exit</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="flex-1 px-3 py-5 sm:px-5 sm:py-8">
        {server.mode === "competitive" && server.challengeId && server.status === "active" && (
          <p className="mx-auto mb-4 max-w-xl rounded-2xl bg-secondary px-4 py-2 text-center text-sm font-semibold text-secondary-foreground">
            <Swords className="mr-1 inline size-4" /> Duel — your partner plays the exact same level. Highest score wins!
          </p>
        )}
        {board}
        {lastError && server.status === "active" && <p className="mt-3 text-center text-sm font-semibold text-danger" role="status">{lastError}</p>}
      </div>

      <AnimatePresence>{server.status !== "active" && server.status !== "abandoned" && <ResultOverlay session={server} onReplay={restart} />}</AnimatePresence>
    </div>
  );
}

function ResultOverlay({ session, onReplay }: { session: SessionDTO; onReplay: () => void }) {
  const won = session.status === "completed";
  const me = session.players[session.myIndex]?.id;
  const rewards = session.result?.rewards?.[me ?? ""];
  const stats = (session.result?.stats ?? {}) as Record<string, number>;
  const nextLevel = rewards?.unlockedLevel ?? (won && session.levelNumber < session.totalLevels ? session.levelNumber + 1 : null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const playNext = async () => {
    if (!nextLevel) return;
    setBusy(true);
    try {
      const mode = session.mode === "competitive" ? "solo" : session.mode;
      const d = await apiFetch<{ session: SessionDTO }>("/api/sessions", { body: { gameSlug: session.gameSlug, levelNumber: nextLevel, mode } });
      router.push(`/play/${d.session.id}`);
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  };
  const challenge = async () => {
    try {
      const d = await apiFetch<{ challenge: { id: string } }>("/api/challenges", { body: { gameSlug: session.gameSlug, levelNumber: session.levelNumber } });
      toast.success("Challenge sent to your partner ⚔️");
      const s = await apiFetch<{ session: SessionDTO }>("/api/sessions", { body: { gameSlug: session.gameSlug, levelNumber: session.levelNumber, mode: "competitive", challengeId: d.challenge.id } });
      router.push(`/play/${s.session.id}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const statLabels: Record<string, string> = { moves: "Moves", timeMs: "Time", hintsUsed: "Hints", wrongGuesses: "Wrong guesses", mismatches: "Misses", penalties: "Thorn penalty", compatibility: "Compatibility", optimalMoves: "Best possible" };
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-end justify-center bg-plum/30 p-3 backdrop-blur-sm sm:items-center">
      {won && <Celebration />}
      <motion.div initial={{ y: 60, scale: 0.95 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", damping: 20 }} className="relative w-full max-w-md rounded-[2rem] bg-white p-6 text-center shadow-2xl" role="dialog" aria-label={won ? "Level complete" : "Level failed"}>
        <div className="text-5xl">{won ? (session.result?.perfect ? "💯" : "🎉") : "💔"}</div>
        <h2 className="mt-2 font-display text-2xl font-semibold text-plum">{won ? (session.result?.perfect ? "Perfect!" : "Level complete!") : "So close!"}</h2>
        {won && <Stars value={session.result?.stars ?? 0} size="text-4xl" />}
        {won && <p className="mt-1 text-3xl font-bold text-gradient">{session.result?.score?.toLocaleString()} pts</p>}
        {!won && <p className="mt-2 text-sm text-muted-foreground">Don&apos;t worry — every attempt makes you better. Try again?</p>}
        <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
          {Object.entries(stats)
            .filter(([k]) => statLabels[k] && !(k === "optimalMoves" && !stats.moves))
            .slice(0, 6)
            .map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-muted px-2 py-2">
                <dt className="text-[11px] font-semibold text-muted-foreground">{statLabels[k]}</dt>
                <dd className="font-bold text-plum">{k === "timeMs" ? formatMs(v) : k === "compatibility" ? `${v}%` : v}</dd>
              </div>
            ))}
        </dl>
        {rewards && (
          <div className="mt-4 space-y-2">
            {rewards.xp > 0 && <p className="rounded-2xl bg-accent px-3 py-2 text-sm font-bold text-primary">+{rewards.xp} XP{rewards.newBest && !rewards.firstCompletion ? " · new best!" : ""}</p>}
            {rewards.unlockedLevel && <p className="text-sm font-semibold text-plum">🔓 Level {rewards.unlockedLevel} unlocked</p>}
            {rewards.achievements.map((a) => (
              <motion.p key={a.key} initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="rounded-2xl bg-secondary px-3 py-2 text-sm font-semibold text-secondary-foreground">
                {a.icon} Achievement: {a.name} (+{a.rewardXP} XP)
              </motion.p>
            ))}
          </div>
        )}
        <div className="mt-6 grid gap-2">
          {won && nextLevel && (
            <Button size="lg" onClick={playNext} loading={busy}>
              Next level →
            </Button>
          )}
          <div className="grid grid-cols-2 gap-2">
            {!session.challengeId ? (
              <Button variant="outline" onClick={onReplay}>
                <RotateCcw /> {won ? "Replay" : "Try again"}
              </Button>
            ) : (
              <Button asChild variant="outline">
                <Link href="/challenges">See duel</Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href={`/games/${session.gameSlug}`}>All levels</Link>
            </Button>
          </div>
          {won && session.players.length === 1 && !session.challengeId && session.gameSlug !== "know-me-quiz" && (
            <Button variant="ghost" onClick={challenge}>
              <Swords /> Challenge my partner on this level
            </Button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
