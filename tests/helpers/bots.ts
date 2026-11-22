/**
 * "Perfect player" bots: given the FULL (server-side) state, return the next
 * action that makes progress. Used to prove every level is completable.
 */
import type { PuzzleState } from "@/games/love-puzzle/engine";
import type { HangmanState } from "@/games/love-hangman/engine";
import type { QuizState } from "@/games/know-me-quiz/engine";
import type { MemoryState } from "@/games/match-my-heart/engine";
import type { MazeState } from "@/games/find-my-heart/engine";
import { tileFor } from "@/games/find-my-heart/engine";
import { DIRS, isDoor, isKey, keyFor, teleportTarget, type Dir, type Pos } from "@/games/find-my-heart/grid";

export function puzzleBot(s: PuzzleState) {
  const from = s.board.findIndex((p, i) => p !== i);
  const to = s.board.indexOf(from); // where the piece that belongs at `from` currently is
  return { type: "swap" as const, from, to };
}

export function hangmanBot(s: HangmanState) {
  const r = s.rounds[s.current];
  const letter = r.answer.split("").find((c) => /[A-Z0-9]/.test(c) && !r.guessed.includes(c))!;
  return { type: "guess" as const, letter };
}

export function quizBot(s: QuizState) {
  const key = s.phase === "answering" ? "answers" : "guesses";
  const q = s.questions.find((x) => !s[key][x.id]);
  if (!q) return { type: "submit" as const };
  const value = s.phase === "guessing" ? s.answers[q.id] : q.type === "choice" ? q.options![0] : "pizza";
  return { type: "answer" as const, qid: q.id, value };
}

export function memoryBot(s: MemoryState) {
  const open = s.faceUp.length === 1 ? s.faceUp[0] : null;
  if (open !== null) {
    const twin = s.cards.findIndex((c, i) => i !== open && c.symbol === s.cards[open].symbol);
    return { type: "flip" as const, index: twin };
  }
  const first = s.cards.findIndex((c) => c.matchedBy === null);
  return { type: "flip" as const, index: first };
}

/** BFS over (position, keys) returning the first direction of a shortest path to the heart. */
export function mazeBot(s: MazeState, player = 0): { type: "move"; dir: Dir } {
  const start = s.positions[player];
  const keysStart = s.keys.slice().sort().join("");
  type Node = { p: Pos; keys: string; first: Dir | null };
  const seen = new Set([`${start.r},${start.c},${keysStart}`]);
  const q: Node[] = [{ p: start, keys: keysStart, first: null }];
  while (q.length) {
    const n = q.shift()!;
    if (tileFor(s, n.p) === "H" && n.first) return { type: "move", dir: n.first };
    for (const [dir, d] of Object.entries(DIRS) as Array<[Dir, Pos]>) {
      let np = { r: n.p.r + d.r, c: n.p.c + d.c };
      const ch = tileFor(s, np);
      if (ch === "#") continue;
      if (isDoor(ch) && !n.keys.includes(keyFor(ch))) continue;
      let keys = n.keys;
      if (isKey(ch) && !keys.includes(ch)) keys = (keys + ch).split("").sort().join("");
      const tp = teleportTarget(s.layout, np);
      if (tp) np = tp;
      const k = `${np.r},${np.c},${keys}`;
      if (seen.has(k)) continue;
      seen.add(k);
      q.push({ p: np, keys, first: n.first ?? dir });
    }
  }
  throw new Error("maze bot found no path");
}

export const BOTS: Record<string, (state: never, player: number) => unknown> = {
  "love-puzzle": puzzleBot as never,
  "love-hangman": hangmanBot as never,
  "know-me-quiz": quizBot as never,
  "match-my-heart": memoryBot as never,
  "find-my-heart": mazeBot as never,
};
