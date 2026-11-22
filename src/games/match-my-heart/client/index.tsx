"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import type { BoardProps, GameClientModule, SetupProps } from "../../client-types";
import { matchMyHeart, type MemoryAction, type MemoryView } from "../engine";
import { THEME_OPTIONS } from "../themes";
import { cn } from "@/lib/utils";

function CardFace({ symbol }: { symbol: string }) {
  if (symbol.startsWith("media:")) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/api/media/${symbol.slice(6)}`} alt="Memory photo" className="size-full rounded-[inherit] object-cover" draggable={false} />;
  }
  return <span className="text-[clamp(1.4rem,6vw,2.6rem)] leading-none">{symbol}</span>;
}

function Board({ view, send, isMyTurn, session, sfx }: BoardProps<MemoryView, MemoryAction>) {
  const n = view.cards.length;
  const cols = n <= 6 ? 3 : n <= 12 ? 4 : n <= 20 ? 5 : n <= 30 ? 6 : 8;
  // a revealed mismatch stays visible briefly, then flips back visually
  const [hidden, setHidden] = useState<number[]>([]);
  const lastMoves = useRef(view.moves);
  const matchedCount = view.cards.filter((c) => c.matchedBy !== null).length;
  const prevMatched = useRef(matchedCount);

  useEffect(() => {
    if (matchedCount > prevMatched.current) sfx("match");
    prevMatched.current = matchedCount;
  }, [matchedCount, sfx]);

  useEffect(() => {
    if (view.moves !== lastMoves.current) {
      lastMoves.current = view.moves;
      if (view.lastMismatch) {
        sfx("error");
        const pair = view.lastMismatch;
        const t = setTimeout(() => setHidden(pair), 1100);
        return () => clearTimeout(t);
      }
    }
    setHidden([]);
  }, [view.moves, view.lastMismatch, sfx]);

  const flip = (i: number) => {
    if (!isMyTurn) return;
    const c = view.cards[i];
    if (c.matchedBy !== null || (view.faceUp.includes(i) && !hidden.includes(i))) return;
    sfx("flip");
    setHidden([]);
    send({ type: "flip", index: i });
  };

  const multi = session.players.length > 1;
  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="rounded-full bg-white/80 px-3 py-1 font-semibold text-plum shadow-sm">
          {matchedCount / 2}/{n / 2} pairs · {view.moves} moves
        </span>
        {multi && (
          <div className="flex gap-2">
            {session.players.map((p, i) => (
              <span key={p.id} className={cn("rounded-full px-3 py-1 text-xs font-bold shadow-sm transition", view.turn === i ? "bg-love text-white" : "bg-white/80 text-plum")}>
                {i === session.myIndex ? "You" : p.name}: {view.pairsBy[i] ?? 0} {view.turn === i && "· turn"}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="grid gap-2 sm:gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {view.cards.map((c, i) => {
          const up = (c.symbol !== null && !hidden.includes(i)) || c.matchedBy !== null;
          return (
            <button key={i} onClick={() => flip(i)} className="perspective aspect-[3/4] w-full" aria-label={up && c.symbol ? `Card ${i + 1}: face up` : `Card ${i + 1}: face down`} disabled={!isMyTurn && !up}>
              <motion.div className="preserve-3d relative size-full" animate={{ rotateY: up ? 180 : 0 }} transition={{ duration: 0.35 }}>
                <div className="backface-hidden absolute inset-0 flex items-center justify-center rounded-2xl bg-love shadow-md ring-2 ring-white">
                  <span className="text-xl text-white/70">♥</span>
                </div>
                <div
                  className={cn(
                    "backface-hidden absolute inset-0 flex items-center justify-center overflow-hidden rounded-2xl bg-white shadow-md ring-2",
                    c.matchedBy !== null ? (c.matchedBy === session.myIndex || !multi ? "ring-emerald-300" : "ring-lavender") : "ring-white",
                  )}
                  style={{ transform: "rotateY(180deg)" }}
                >
                  {c.symbol && <CardFace symbol={c.symbol} />}
                </div>
              </motion.div>
            </button>
          );
        })}
      </div>
      {multi && !isMyTurn && <p className="mt-3 text-center text-sm font-semibold text-lavender">Your partner is flipping…</p>}
    </div>
  );
}

function Setup({ value, onChange }: SetupProps<{ theme?: string }>) {
  const current = value.theme ?? "hearts";
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-plum">Card theme</p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {THEME_OPTIONS.map((t) => (
          <button
            key={t.id}
            onClick={() => onChange({ ...value, theme: t.id })}
            aria-pressed={current === t.id}
            className={cn("flex flex-col items-center gap-1 rounded-2xl border bg-white/80 px-2 py-3 text-xs font-semibold transition", current === t.id ? "border-transparent ring-2 ring-rose" : "border-border")}
          >
            <span className="text-2xl">{t.preview}</span>
            {t.name}
          </button>
        ))}
      </div>
    </div>
  );
}

const mod: GameClientModule<MemoryView, MemoryAction> = { Board, Setup: Setup as GameClientModule["Setup"], defaultOptions: { theme: "hearts" }, engine: matchMyHeart as never };
export default mod;
