"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, HeartCrack, Lightbulb } from "lucide-react";
import type { BoardProps, GameClientModule } from "../../client-types";
import { loveHangman, type HangmanAction, type HangmanView } from "../engine";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];

/** The cute heart character whose mood follows the remaining lives. */
function HeartBuddy({ livesLeft, max }: { livesLeft: number; max: number }) {
  const ratio = livesLeft / max;
  const mood = ratio > 0.66 ? "happy" : ratio > 0.33 ? "worried" : ratio > 0 ? "scared" : "sad";
  const mouth = { happy: "M38 58 Q50 68 62 58", worried: "M40 62 Q50 58 60 62", scared: "M42 62 Q50 54 58 62", sad: "M38 64 Q50 54 62 64" }[mood];
  return (
    <motion.svg viewBox="0 0 100 100" className="size-24 sm:size-28" animate={{ rotate: mood === "scared" ? [-3, 3, -3] : 0, scale: mood === "happy" ? [1, 1.05, 1] : 1 }} transition={{ repeat: Infinity, duration: mood === "scared" ? 0.4 : 1.8 }} aria-hidden>
      <defs>
        <linearGradient id="hb" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff8fb3" />
          <stop offset="1" stopColor="#c48ef0" />
        </linearGradient>
      </defs>
      <path d="M50 88 C20 66 6 50 10 30 C14 12 38 8 50 26 C62 8 86 12 90 30 C94 50 80 66 50 88Z" fill="url(#hb)" opacity={0.35 + 0.65 * ratio} />
      {ratio <= 0 && <path d="M50 26 L44 44 L54 52 L46 70" stroke="#fff" strokeWidth="3" fill="none" />}
      <circle cx="38" cy="44" r="5" fill="#2f2140" />
      <circle cx="62" cy="44" r="5" fill="#2f2140" />
      <circle cx="40" cy="42" r="1.6" fill="#fff" />
      <circle cx="64" cy="42" r="1.6" fill="#fff" />
      <circle cx="30" cy="54" r="4" fill="#ff6f9f" opacity=".5" />
      <circle cx="70" cy="54" r="4" fill="#ff6f9f" opacity=".5" />
      <path d={mouth} stroke="#2f2140" strokeWidth="3" fill="none" strokeLinecap="round" />
      {mood === "scared" && <path d="M74 30 q3 6 0 9 q-3 -3 0 -9z" fill="#8fd3e8" />}
    </motion.svg>
  );
}

function Board({ view, send, isMyTurn, session, sfx }: BoardProps<HangmanView, HangmanAction>) {
  const current = view.current;
  const round = view.rounds[current];
  const livesLeft = view.maxWrong - round.wrong;
  const prev = useRef({ wrong: round.wrong, current: view.current, revealed: round.masked });

  useEffect(() => {
    if (current !== prev.current.current) sfx("win");
    else if (round.wrong > prev.current.wrong) sfx("error");
    else if (round.masked !== prev.current.revealed) sfx("match");
    prev.current = { wrong: round.wrong, current, revealed: round.masked };
  }, [current, round.wrong, round.masked, sfx]);

  const guess = (letter: string) => {
    if (!isMyTurn || round.status !== "active" || round.guessed.includes(letter)) return;
    send({ type: "guess", letter });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement)?.tagName === "INPUT" || (e.target as HTMLElement)?.tagName === "TEXTAREA") return;
      const k = e.key.toUpperCase();
      if (/^[A-Z0-9]$/.test(k)) guess(k);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const words = round.masked.split(" ");
  const needsDigits = /[0-9]/.test(round.masked.replace(/_/g, "")) || false;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-5">
      <div className="flex w-full items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-bold uppercase tracking-widest text-primary">
            Word {view.current + 1} of {view.rounds.length}
          </span>
          <span className="rounded-full bg-secondary px-3 py-1 text-sm font-semibold text-secondary-foreground">{round.category}</span>
        </div>
        <HeartBuddy livesLeft={livesLeft} max={view.maxWrong} />
      </div>

      <div className="flex gap-1.5" aria-label={`${livesLeft} hearts left`}>
        {Array.from({ length: view.maxWrong }, (_, i) => (
          <motion.span key={i} animate={i >= livesLeft ? { scale: [1.3, 1], rotate: [0, -12, 0] } : {}} transition={{ duration: 0.4 }}>
            {i < livesLeft ? <Heart className="size-6 fill-rose text-rose" /> : <HeartCrack className="size-6 text-gray-300" />}
          </motion.span>
        ))}
      </div>

      <div className="flex min-h-24 flex-wrap justify-center gap-x-5 gap-y-3 rounded-3xl bg-white/80 px-4 py-6 shadow-sm" aria-live="polite">
        {words.map((w, wi) => (
          <div key={wi} className="flex gap-1">
            {w.split("").map((ch, ci) => (
              <motion.span
                key={`${wi}-${ci}-${ch}`}
                initial={ch !== "_" ? { rotateX: 90 } : false}
                animate={{ rotateX: 0 }}
                className={cn(
                  "flex h-11 w-8 items-center justify-center rounded-xl text-xl font-bold sm:h-12 sm:w-9 sm:text-2xl",
                  ch === "_" ? "border-b-4 border-rose/40 bg-muted/60 text-transparent" : /[A-Z0-9]/.test(ch) ? "bg-gradient-to-b from-white to-accent text-plum shadow-sm" : "text-plum",
                )}
              >
                {ch === "_" ? "·" : ch}
              </motion.span>
            ))}
          </div>
        ))}
      </div>

      <AnimatePresence>
        {round.hint && (
          <motion.p initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl bg-amber-50 px-4 py-2 text-center text-sm text-amber-800">
            💡 {round.hint}
          </motion.p>
        )}
      </AnimatePresence>

      {!isMyTurn && <p className="text-sm font-semibold text-lavender">Waiting for your partner…</p>}

      <div className="w-full space-y-1.5" role="group" aria-label="Letters">
        {[...ROWS, ...(needsDigits ? ["1234567890"] : [])].map((row) => (
          <div key={row} className="flex justify-center gap-1 sm:gap-1.5">
            {row.split("").map((l) => {
              const used = round.guessed.includes(l);
              const hit = used && round.masked.includes(l);
              return (
                <button
                  key={l}
                  onClick={() => guess(l)}
                  disabled={used || round.status !== "active" || !isMyTurn}
                  className={cn(
                    "h-12 min-w-0 flex-1 rounded-xl text-base font-bold shadow-sm transition active:scale-90 sm:h-12 sm:max-w-11",
                    !used && "bg-white text-plum hover:bg-accent",
                    hit && "bg-emerald-100 text-emerald-700",
                    used && !hit && "bg-gray-100 text-gray-300 line-through",
                  )}
                  aria-label={`Guess ${l}`}
                >
                  {l}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <Button variant="soft" size="sm" onClick={() => send({ type: "hint" })} disabled={view.hintsUsed >= view.hintsAllowed || round.status !== "active"}>
          <Lightbulb /> {round.clueRevealed ? "Reveal a letter" : "Show clue"} ({view.hintsAllowed - view.hintsUsed})
        </Button>
        {session.players.length > 1 && <span className="text-xs text-muted-foreground">Guessing together 🤝</span>}
      </div>
      {view.custom && <p className="text-xs text-muted-foreground">A secret word written just for you 💌</p>}
    </div>
  );
}

const mod: GameClientModule<HangmanView, HangmanAction> = { Board, engine: loveHangman as never };
export default mod;
