"use client";

import { useEffect, useRef } from "react";
import { useServerClock } from "@/hooks/use-server-clock";
import { motion } from "framer-motion";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, KeyRound, Timer } from "lucide-react";
import type { BoardProps, GameClientModule } from "../../client-types";
import { findMyHeart, tileFor, type MazeAction, type MazeState } from "../engine";
import type { Dir } from "../grid";
import { cn, formatMs } from "@/lib/utils";

const KEY_COLORS: Record<string, string> = { a: "#f59e0b", b: "#06b6d4", c: "#a855f7" };
const PLAYER_COLORS = ["#e0679e", "#8b6cf0"];

function Tile({ ch }: { ch: string }) {
  if (ch === "#") return <div className="size-full rounded-[3px] bg-gradient-to-br from-[#5b4396] to-[#3f2d72]" />;
  const base = "flex size-full items-center justify-center bg-[#fff8fb]";
  if (ch >= "a" && ch <= "c")
    return (
      <div className={base}>
        <KeyRound className="size-[70%]" style={{ color: KEY_COLORS[ch] }} />
      </div>
    );
  if (ch >= "A" && ch <= "C" && ch !== "H")
    return (
      <div className="flex size-full items-center justify-center rounded-[3px]" style={{ background: KEY_COLORS[ch.toLowerCase()] }}>
        <span className="text-[60%] font-black text-white">🔒</span>
      </div>
    );
  if (ch >= "1" && ch <= "4")
    return (
      <div className={base}>
        <span className="flex size-[80%] animate-spin items-center justify-center rounded-full bg-gradient-to-br from-cyan-300 to-violet-400 text-[55%] font-black text-white [animation-duration:4s]">{ch}</span>
      </div>
    );
  if (ch === "*") return <div className={cn(base, "text-[70%]")}>🌵</div>;
  if (ch === "H")
    return (
      <div className={base}>
        <span className="animate-[var(--animate-heartbeat)] text-[80%]">💖</span>
      </div>
    );
  return <div className={base} />;
}

function Board({ view, send, session, sfx }: BoardProps<MazeState, MazeAction>) {
  const rows = view.layout.length;
  const cols = view.layout[0].length;
  const me = Math.max(0, session.myIndex);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const lastEvent = useRef(view.lastEvent);
  const tickSent = useRef(false);

  useEffect(() => {
    const e = view.lastEvent;
    if (e && e !== lastEvent.current && JSON.stringify(e) !== JSON.stringify(lastEvent.current)) {
      if (e.type === "key" || e.type === "door") sfx("key");
      if (e.type === "teleport") sfx("teleport");
      if (e.type === "thorn") sfx("error");
      if (e.type === "heart") sfx("match");
    }
    lastEvent.current = e;
  }, [view.lastEvent, sfx]);

  const move = (dir: Dir) => {
    if (view.reached[me]) return;
    send({ type: "move", dir });
  };

  useEffect(() => {
    const map: Record<string, Dir> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right" };
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT" || (e.target as HTMLElement)?.tagName === "TEXTAREA") return;
      const dir = map[e.key];
      if (dir) {
        e.preventDefault();
        move(dir);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // countdown for timed mazes (server is authoritative; we just display + nudge at zero)
  const timed = view.timeLimitMs !== null;
  const started = session.timing.firstActionAt ? new Date(session.timing.firstActionAt).getTime() : null;
  const serverNow = useServerClock(session.timing.serverNow, timed && Boolean(started), 250);
  const remaining = timed ? (started ? view.timeLimitMs! - (serverNow - started) : view.timeLimitMs!) : null;
  useEffect(() => {
    if (remaining !== null && remaining <= 0 && !tickSent.current && !view.timedOut) {
      tickSent.current = true;
      send({ type: "tick" });
    }
  }, [remaining, view.timedOut, send]);

  const onTouchStart = (e: React.TouchEvent) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
  };

  return (
    <div className="mx-auto flex w-full max-w-[min(94vw,620px)] flex-col items-center gap-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-2 text-sm">
        <span className="rounded-full bg-white/80 px-3 py-1 font-semibold text-plum shadow-sm">
          {view.moves} moves{view.penalties ? ` · +${view.penalties} thorns` : ""}
        </span>
        <div className="flex items-center gap-2">
          {view.keys.map((k) => (
            <span key={k} className="flex items-center gap-1 rounded-full bg-white/80 px-2 py-1 text-xs font-bold shadow-sm" style={{ color: KEY_COLORS[k] }}>
              <KeyRound className="size-3.5" /> {k.toUpperCase()}
            </span>
          ))}
          {remaining !== null && (
            <span className={cn("flex items-center gap-1 rounded-full px-3 py-1 font-bold shadow-sm", remaining < 15000 ? "animate-pulse bg-rose-100 text-rose-600" : "bg-white/80 text-plum")}>
              <Timer className="size-4" /> {formatMs(Math.max(0, remaining))}
            </span>
          )}
        </div>
      </div>
      <div
        className="relative grid w-full touch-none overflow-hidden rounded-2xl border-4 border-[#3f2d72] bg-[#3f2d72] shadow-[var(--shadow-glow)]"
        style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, aspectRatio: `${cols} / ${rows}` }}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        role="application"
        aria-label="Maze. Use arrow keys, swipe, or the buttons below to move."
      >
        {view.layout.map((row, r) => row.split("").map((_, c) => <Tile key={`${r}-${c}`} ch={tileFor(view, { r, c })} />))}
        {view.positions.map((p, i) => (
          <motion.div
            key={i}
            className="absolute flex items-center justify-center"
            style={{ width: `${100 / cols}%`, height: `${100 / rows}%` }}
            animate={{ left: `${(p.c / cols) * 100}%`, top: `${(p.r / rows) * 100}%` }}
            transition={{ type: "spring", stiffness: 500, damping: 35 }}
          >
            <span className="flex size-[86%] items-center justify-center rounded-full text-[60%] font-black text-white shadow-lg ring-2 ring-white" style={{ background: PLAYER_COLORS[i] }}>
              {view.reached[i] ? "♥" : i === me ? "★" : session.players[i]?.name?.[0] ?? "♥"}
            </span>
          </motion.div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2 md:hidden" aria-label="Direction pad">
        <span />
        <PadButton dir="up" onPress={move} />
        <span />
        <PadButton dir="left" onPress={move} />
        <PadButton dir="down" onPress={move} />
        <PadButton dir="right" onPress={move} />
      </div>
      <p className="text-center text-xs text-muted-foreground">
        {view.positions.length > 1 ? "You're ★ — keys are shared. Both of you must reach the heart!" : "Arrow keys / WASD, swipe, or use the pad."}
        {view.reached[me] && view.positions.length > 1 && !view.reached.every(Boolean) ? " You made it — guide your partner home 💕" : ""}
      </p>
    </div>
  );
}

function PadButton({ dir, onPress }: { dir: Dir; onPress: (d: Dir) => void }) {
  const Icon = { up: ArrowUp, down: ArrowDown, left: ArrowLeft, right: ArrowRight }[dir];
  return (
    <button onClick={() => onPress(dir)} className="flex size-16 items-center justify-center rounded-2xl bg-white text-plum shadow-md active:scale-90 active:bg-accent" aria-label={`Move ${dir}`}>
      <Icon className="size-7" />
    </button>
  );
}

const mod: GameClientModule<MazeState, MazeAction> = {
  Board,
  engine: findMyHeart as never,
  predict: (view, action, myIndex) => findMyHeart.applyAction(view, action, { playerId: "me", index: myIndex }, { now: Date.now(), elapsedMs: 0 }),
};
export default mod;
