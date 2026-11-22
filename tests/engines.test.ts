/** Rule-level unit tests for each engine: illegal moves, redaction, scoring, determinism. */
import { describe, expect, it } from "vitest";
import { lovePuzzle, minSwaps } from "@/games/love-puzzle/engine";
import { loveHangman } from "@/games/love-hangman/engine";
import { knowMeQuiz } from "@/games/know-me-quiz/engine";
import { matchMyHeart } from "@/games/match-my-heart/engine";
import { findMyHeart } from "@/games/find-my-heart/engine";
import { fuzzyMatch } from "@/games/core/scoring";
import { createRng } from "@/games/core/rng";
import { GameRuleError } from "@/games/core/types";

const ctx = { now: 0, elapsedMs: 1000 };
const actor = (index = 0) => ({ playerId: `u${index}`, index });
const lvl = <C>(e: { levels: Array<{ config: C }> }, n: number) => ({ levelNumber: n, config: e.levels[n - 1].config });

describe("core utilities", () => {
  it("seeded RNG is deterministic", () => {
    const a = createRng("x");
    const b = createRng("x");
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it("fuzzy text matching tolerates case, articles and typos", () => {
    expect(fuzzyMatch("The Pizza", "pizza")).toBe(true);
    expect(fuzzyMatch("lasagna", "lasagne")).toBe(true);
    expect(fuzzyMatch("sushi", "tacos")).toBe(false);
  });
});

describe("Love Puzzle", () => {
  const init = () => lovePuzzle.createInitialState({ seed: "s", mode: "solo", players: ["u0"], level: lvl(lovePuzzle, 3), options: { image: "builtin:sunset-hearts" } });
  it("same seed gives the same shuffle", () => {
    expect(init().board).toEqual(init().board);
  });
  it("never starts solved and records optimal moves", () => {
    const s = init();
    expect(s.board.every((p, i) => p === i)).toBe(false);
    expect(s.optimalMoves).toBe(minSwaps(s.board));
  });
  it("rejects moving locked pieces", () => {
    let s = init();
    const from = s.board.findIndex((p, i) => p !== i);
    const to = s.board.indexOf(from);
    s = lovePuzzle.applyAction(s, { type: "swap", from, to }, actor(), ctx);
    expect(() => lovePuzzle.applyAction(s, { type: "swap", from, to: (from + 1) % 9 }, actor(), ctx)).toThrow(GameRuleError);
  });
  it("limits hints", () => {
    let s = init();
    for (let i = 0; i < s.maxHints; i++) s = lovePuzzle.applyAction(s, { type: "hint" }, actor(), ctx);
    expect(() => lovePuzzle.applyAction(s, { type: "hint" }, actor(), ctx)).toThrow(/No hints/);
  });
  it("rejects client-supplied image paths", () => {
    expect(lovePuzzle.optionsSchema.safeParse({ image: "../../etc/passwd" }).success).toBe(false);
  });
});

describe("Love Hangman", () => {
  const init = () => loveHangman.createInitialState({ seed: "s", mode: "solo", players: ["u0"], level: lvl(loveHangman, 1), options: {} });
  it("never reveals the answer in the player view while active", () => {
    const view = loveHangman.getPlayerView(init(), 0) as { rounds: Array<{ answer: string | null; masked: string; hint: string | null }> };
    expect(view.rounds.every((r) => r.answer === null && r.hint === null)).toBe(true);
    expect(JSON.stringify(view)).not.toMatch(/"answer":"[A-Z]/);
  });
  it("wrong guesses break hearts and eventually fail", () => {
    let s = init();
    const answer = s.rounds[0].answer;
    const wrong = "QXZJVKWYBF".split("").filter((c) => !answer.includes(c));
    for (let i = 0; i < s.maxWrong; i++) s = loveHangman.applyAction(s, { type: "guess", letter: wrong[i] }, actor(), ctx);
    expect(loveHangman.getStatus(s).status).toBe("failed");
  });
  it("rejects repeated letters", () => {
    let s = init();
    s = loveHangman.applyAction(s, { type: "guess", letter: "E" }, actor(), ctx);
    expect(() => loveHangman.applyAction(s, { type: "guess", letter: "E" }, actor(), ctx)).toThrow(GameRuleError);
  });
  it("ignores a client-provided custom word (only trusted server data counts)", async () => {
    const opts = await loveHangman.resolveOptions!({ custom: { answer: "HACK", category: "x", hint: "x" } }, {
      userId: "u",
      coupleId: null,
      assertMediaAccess: async () => {},
      listCoupleMediaIds: async () => [],
      listCustomQuestions: async () => [],
    });
    expect(opts.custom).toBeUndefined();
  });
});

describe("How Well Do You Know Me?", () => {
  const init = () => knowMeQuiz.createInitialState({ seed: "s", mode: "async", players: ["a", "b"], level: lvl(knowMeQuiz, 1), options: {} });
  it("requires two players", () => {
    expect(() => knowMeQuiz.createInitialState({ seed: "s", mode: "async", players: ["a"], level: lvl(knowMeQuiz, 1), options: {} })).toThrow();
  });
  it("hides the subject's answers from the guesser until the reveal", () => {
    let s = init();
    const q = s.questions[0];
    s = knowMeQuiz.applyAction(s, { type: "answer", qid: q.id, value: q.options![1] }, actor(0), ctx);
    expect((knowMeQuiz.getPlayerView(s, 1) as { answers: object }).answers).toEqual({});
    expect((knowMeQuiz.getPlayerView(s, 0) as { answers: Record<string, string> }).answers[q.id]).toBe(q.options![1]);
  });
  it("enforces turn order", () => {
    const s = init();
    expect(() => knowMeQuiz.applyAction(s, { type: "answer", qid: s.questions[0].id, value: "x" }, actor(1), ctx)).toThrow(/answering first/);
  });
});

describe("Match My Heart", () => {
  it("hides face-down symbols and takes turns in co-op", () => {
    let s = matchMyHeart.createInitialState({ seed: "s", mode: "coop", players: ["a", "b"], level: lvl(matchMyHeart, 2), options: { theme: "animals" } });
    const view = matchMyHeart.getPlayerView(s, 0) as { cards: Array<{ symbol: string | null }> };
    expect(view.cards.every((c) => c.symbol === null)).toBe(true);
    const first = 0;
    const mismatch = s.cards.findIndex((c, i) => i !== first && c.symbol !== s.cards[first].symbol);
    s = matchMyHeart.applyAction(s, { type: "flip", index: first }, actor(0), ctx);
    s = matchMyHeart.applyAction(s, { type: "flip", index: mismatch }, actor(0), ctx);
    expect(s.turn).toBe(1);
    expect(() => matchMyHeart.applyAction(s, { type: "flip", index: 2 }, actor(0), ctx)).toThrow(/partner's turn/);
  });
});

describe("Find My Heart", () => {
  it("blocks walls and locked doors", () => {
    const s = findMyHeart.createInitialState({ seed: "s", mode: "solo", players: ["a"], level: lvl(findMyHeart, 5), options: {} });
    // the start tile is surrounded by walls on top/left
    expect(() => findMyHeart.applyAction(s, { type: "move", dir: "up" }, actor(), ctx)).toThrow(/wall/);
  });
  it("times out on timed levels", () => {
    const s = findMyHeart.createInitialState({ seed: "s", mode: "solo", players: ["a"], level: lvl(findMyHeart, 9), options: {} });
    const after = findMyHeart.applyAction(s, { type: "tick" }, actor(), { now: 0, elapsedMs: 10 * 60_000 });
    expect(findMyHeart.getStatus(after).status).toBe("failed");
  });
  it("rejects unsolvable admin layouts", () => {
    const r = findMyHeart.configSchema.safeParse({ layout: ["#####", "#S#H#", "#####"], parTimeSec: 10, timeLimitSec: null });
    expect(r.success).toBe(false);
  });
});
