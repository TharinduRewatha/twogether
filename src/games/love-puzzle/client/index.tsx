"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, Lightbulb, Lock } from "lucide-react";
import { motion } from "framer-motion";
import type { BoardProps, GameClientModule, SetupProps } from "../../client-types";
import { lovePuzzle, type PuzzleAction, type PuzzleState } from "../engine";
import { BUILTIN_PUZZLE_IMAGES, puzzleImageUrl } from "../images";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api-client";

function Board({ view, send, session, partnerCursor, sendCursor, sfx }: BoardProps<PuzzleState, PuzzleAction>) {
  const { rows, cols, board } = view;
  const url = puzzleImageUrl(view.image);
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ from: number; x: number; y: number; w: number; h: number; moved: boolean } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const prevCorrect = useRef(board.filter((p, i) => p === i).length);

  useEffect(() => {
    const correct = board.filter((p, i) => p === i).length;
    if (correct > prevCorrect.current) sfx("lock");
    prevCorrect.current = correct;
  }, [board, sfx]);

  const locked = (pos: number) => board[pos] === pos;
  const pieceStyle = (pieceId: number): React.CSSProperties => {
    const r = Math.floor(pieceId / cols);
    const c = pieceId % cols;
    return {
      backgroundImage: `url(${url})`,
      backgroundSize: `${cols * 100}% ${rows * 100}%`,
      backgroundPosition: `${cols > 1 ? (c / (cols - 1)) * 100 : 0}% ${rows > 1 ? (r / (rows - 1)) * 100 : 0}%`,
    };
  };

  const doSwap = (from: number, to: number) => {
    if (from === to || locked(from) || locked(to)) return;
    sfx("place");
    send({ type: "swap", from, to });
  };

  const onTap = (pos: number) => {
    if (locked(pos)) return;
    if (selected === null) {
      setSelected(pos);
      sfx("tap");
      sendCursor({ selected: pos });
    } else {
      doSwap(selected, pos);
      setSelected(null);
      sendCursor({ selected: null });
    }
  };

  const onPointerDown = (e: React.PointerEvent, pos: number) => {
    if (locked(pos) || e.button > 0) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ from: pos, x: e.clientX, y: e.clientY, w: rect.width, h: rect.height, moved: false });
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const moved = drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6;
    if (moved && !drag.moved) sendCursor({ selected: drag.from });
    setDrag({ ...drag, x: e.clientX, y: e.clientY, moved });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!drag) return;
    const d = drag;
    setDrag(null);
    if (!d.moved) return onTap(d.from);
    const el = document.elementsFromPoint(e.clientX, e.clientY).find((n) => (n as HTMLElement).dataset?.pos !== undefined) as HTMLElement | undefined;
    sendCursor({ selected: null });
    if (el) doSwap(d.from, Number(el.dataset.pos));
  };

  const hintPos = view.hint ? board.indexOf(view.hint.piece) : -1;
  const partnerSel = typeof partnerCursor?.selected === "number" ? (partnerCursor.selected as number) : null;
  const partnerMoved = view.lastMove && view.lastMove.by !== session.myIndex ? [view.lastMove.from, view.lastMove.to] : [];

  return (
    <div className="mx-auto w-full max-w-[min(92vw,640px)] select-none">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="rounded-full bg-white/80 px-3 py-1 font-semibold text-plum shadow-sm">
          {board.filter((p, i) => p === i).length}/{board.length} placed · {view.moves} moves
        </span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onPointerDown={() => setShowPreview(true)} onPointerUp={() => setShowPreview(false)} onPointerLeave={() => setShowPreview(false)} onClick={() => setShowPreview((s) => !s)}>
            <Eye /> Preview
          </Button>
          <Button variant="soft" size="sm" disabled={view.hintsUsed >= view.maxHints} onClick={() => send({ type: "hint" })}>
            <Lightbulb /> Hint ({view.maxHints - view.hintsUsed})
          </Button>
        </div>
      </div>
      <div
        ref={boardRef}
        className="relative grid touch-none overflow-hidden rounded-3xl border-4 border-white bg-white shadow-[var(--shadow-glow)]"
        style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, aspectRatio: "1 / 1", gap: rows > 6 ? 1 : 2 }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => setDrag(null)}
      >
        {board.map((pieceId, pos) => {
          const isLocked = pieceId === pos;
          return (
            <button
              key={pos}
              data-pos={pos}
              aria-label={`Piece ${pieceId + 1} at position ${pos + 1}${isLocked ? ", locked" : ""}`}
              onPointerDown={(e) => onPointerDown(e, pos)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onTap(pos)}
              className={cn(
                "relative bg-no-repeat outline-none transition-[filter,transform] duration-150 focus-visible:z-10 focus-visible:ring-4 focus-visible:ring-lavender",
                !isLocked && "cursor-grab active:cursor-grabbing",
                selected === pos && "z-10 scale-[0.92] ring-4 ring-rose",
                drag?.from === pos && drag.moved && "opacity-30",
                partnerSel === pos && "ring-4 ring-lavender",
                hintPos === pos && "animate-pulse ring-4 ring-amber-300",
                view.hint?.target === pos && "ring-4 ring-amber-300/70",
                partnerMoved.includes(pos) && "animate-[pulse_1s_ease-in-out_2]",
              )}
              style={pieceStyle(pieceId)}
            >
              {isLocked && rows <= 5 && <Lock className="absolute right-1 top-1 size-3 text-white/90 drop-shadow" aria-hidden />}
            </button>
          );
        })}
        {showPreview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="Completed picture preview" className="pointer-events-none absolute inset-0 size-full object-cover opacity-95" />
        )}
      </div>
      {drag?.moved && (
        <div
          className="pointer-events-none fixed z-50 rounded-lg shadow-2xl ring-4 ring-white"
          style={{ ...pieceStyle(board[drag.from]), width: drag.w, height: drag.h, left: drag.x - drag.w / 2, top: drag.y - drag.h / 2, transform: "rotate(-3deg) scale(1.08)" }}
        />
      )}
      <p className="mt-3 text-center text-xs text-muted-foreground">Drag a piece onto another to swap — or tap one, then tap where it goes.</p>
    </div>
  );
}

function Setup({ value, onChange, signedIn }: SetupProps<{ image?: string }>) {
  const [photos, setPhotos] = useState<Array<{ id: string; url: string }>>([]);
  useEffect(() => {
    if (!signedIn) return;
    apiFetch<{ media: Array<{ id: string; url: string }> }>("/api/media")
      .then((d) => setPhotos(d.media))
      .catch(() => {});
  }, [signedIn]);
  const current = value.image ?? "builtin:sunset-hearts";
  const options = [...photos.map((p) => ({ ref: `media:${p.id}`, url: p.url, name: "Our photo" })), ...BUILTIN_PUZZLE_IMAGES.map((i) => ({ ref: `builtin:${i.id}`, url: puzzleImageUrl(`builtin:${i.id}`), name: i.name }))];
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-plum">Choose your picture</p>
      <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
        {options.map((o) => (
          <motion.button
            key={o.ref}
            whileTap={{ scale: 0.95 }}
            onClick={() => onChange({ ...value, image: o.ref })}
            className={cn("relative size-20 shrink-0 overflow-hidden rounded-2xl ring-offset-2 transition", current === o.ref ? "ring-4 ring-rose" : "ring-1 ring-border")}
            aria-label={o.name}
            aria-pressed={current === o.ref}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={o.url} alt="" className="size-full object-cover" loading="lazy" />
          </motion.button>
        ))}
      </div>
      {signedIn && !photos.length && <p className="text-xs text-muted-foreground">Tip: upload photos in Our Memories to puzzle with your own pictures.</p>}
    </div>
  );
}

const mod: GameClientModule<PuzzleState, PuzzleAction> = {
  Board,
  Setup: Setup as GameClientModule["Setup"],
  defaultOptions: { image: "builtin:sunset-hearts" },
  engine: lovePuzzle as never,
  predict: (view, action, myIndex) => lovePuzzle.applyAction(view, action, { playerId: "me", index: myIndex }, { now: Date.now(), elapsedMs: 0 }),
};
export default mod;
