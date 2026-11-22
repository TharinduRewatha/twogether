import { z } from "zod";
import { defineGame, GameRuleError, type GameResult, type StatusInfo } from "../core/types";
import { createRng, pickN } from "../core/rng";
import { clamp } from "../core/scoring";
import { hangmanLevels } from "./levels";
import { loveHangmanMeta } from "./meta";

const answerSchema = z
  .string()
  .trim()
  .min(2)
  .max(60)
  .transform((s) => s.toUpperCase())
  .refine((s) => /[A-Z]/.test(s) && /^[A-Z0-9 '\-!?,.&]+$/.test(s), "Use letters, numbers, spaces and basic punctuation");

export const hangmanWordSchema = z.object({
  answer: answerSchema,
  category: z.string().trim().min(1).max(40),
  hint: z.string().trim().min(1).max(140),
});
export type HangmanWord = z.infer<typeof hangmanWordSchema>;

export const hangmanConfigSchema = z.object({
  rounds: z.number().int().min(1).max(6),
  maxWrong: z.number().int().min(2).max(10),
  hintsAllowed: z.number().int().min(0).max(6),
  parTimeSec: z.number().int().min(20).max(3600),
  words: z.array(hangmanWordSchema).min(1).max(200),
});
export type HangmanConfig = z.infer<typeof hangmanConfigSchema>;

export const hangmanOptionsSchema = z.object({
  /** Filled by the server ONLY (from a partner's custom challenge). Client input is ignored. */
  custom: hangmanWordSchema.optional(),
});
export type HangmanOptions = z.infer<typeof hangmanOptionsSchema>;

export const hangmanActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("guess"), letter: z.string().regex(/^[A-Za-z0-9]$/).transform((s) => s.toUpperCase()) }),
  z.object({ type: z.literal("hint") }),
]);
export type HangmanAction = z.infer<typeof hangmanActionSchema>;

export interface HangmanRound {
  answer: string;
  category: string;
  hint: string;
  guessed: string[];
  wrong: number;
  clueRevealed: boolean;
  status: "active" | "solved" | "failed";
  solvedBy: number | null;
}

export interface HangmanState {
  rounds: HangmanRound[];
  current: number;
  maxWrong: number;
  hintsAllowed: number;
  hintsUsed: number;
  parTimeMs: number;
  custom: boolean;
  guessesBy: number[];
}

const isLetter = (c: string) => /[A-Z0-9]/.test(c);
export const uniqueLetters = (answer: string) => new Set(answer.split("").filter(isLetter)).size;
export const isRoundSolved = (r: Pick<HangmanRound, "answer" | "guessed">) =>
  r.answer.split("").every((c) => !isLetter(c) || r.guessed.includes(c));

export function maskAnswer(answer: string, guessed: string[]) {
  return answer
    .split("")
    .map((c) => (isLetter(c) && !guessed.includes(c) ? "_" : c))
    .join("");
}

export const loveHangman = defineGame<HangmanConfig, HangmanState, HangmanAction, HangmanOptions>({
  slug: "love-hangman",
  meta: loveHangmanMeta,
  configSchema: hangmanConfigSchema,
  optionsSchema: hangmanOptionsSchema,
  actionSchema: hangmanActionSchema,
  levels: hangmanLevels,

  async resolveOptions(_raw, services) {
    // Never trust a client-provided "custom" word — only the platform may inject it.
    const custom = services.trusted?.custom;
    return custom ? { custom: hangmanWordSchema.parse(custom) } : {};
  },

  createInitialState({ seed, level, options, players }) {
    const cfg = level.config;
    const rng = createRng(`${seed}:hangman`);
    const words = options?.custom ? [options.custom] : pickN(rng, cfg.words, cfg.rounds);
    return {
      rounds: words.map((wd) => ({
        answer: wd.answer.toUpperCase(),
        category: wd.category,
        hint: wd.hint,
        guessed: [],
        wrong: 0,
        clueRevealed: false,
        status: "active",
        solvedBy: null,
      })),
      current: 0,
      maxWrong: cfg.maxWrong,
      hintsAllowed: options?.custom ? Math.max(1, cfg.hintsAllowed) : cfg.hintsAllowed,
      hintsUsed: 0,
      parTimeMs: cfg.parTimeSec * 1000,
      custom: Boolean(options?.custom),
      guessesBy: players.map(() => 0),
    };
  },

  applyAction(state, action, actor) {
    const round = state.rounds[state.current];
    if (!round || round.status !== "active") throw new GameRuleError("This game is over");
    const rounds = state.rounds.slice();
    if (action.type === "hint") {
      if (state.hintsUsed >= state.hintsAllowed) throw new GameRuleError("No hints left");
      let next: HangmanRound;
      if (!round.clueRevealed) {
        next = { ...round, clueRevealed: true };
      } else {
        const missing = round.answer.split("").find((c) => isLetter(c) && !round.guessed.includes(c));
        if (!missing) throw new GameRuleError("Nothing left to reveal");
        next = { ...round, guessed: [...round.guessed, missing] };
      }
      if (isRoundSolved(next)) next = { ...next, status: "solved", solvedBy: actor.index };
      rounds[state.current] = next;
      const current = next.status === "solved" && state.current < rounds.length - 1 ? state.current + 1 : state.current;
      return { ...state, rounds, hintsUsed: state.hintsUsed + 1, current };
    }
    const letter = action.letter;
    if (round.guessed.includes(letter)) throw new GameRuleError(`You already tried ${letter}`);
    const hit = round.answer.includes(letter);
    let next: HangmanRound = {
      ...round,
      guessed: [...round.guessed, letter],
      wrong: hit ? round.wrong : round.wrong + 1,
    };
    if (isRoundSolved(next)) next = { ...next, status: "solved", solvedBy: actor.index };
    else if (next.wrong >= state.maxWrong) next = { ...next, status: "failed" };
    rounds[state.current] = next;
    const guessesBy = state.guessesBy.slice();
    guessesBy[actor.index] = (guessesBy[actor.index] ?? 0) + 1;
    const current = next.status === "solved" && state.current < rounds.length - 1 ? state.current + 1 : state.current;
    return { ...state, rounds, current, guessesBy };
  },

  getStatus(state): StatusInfo {
    const solved = state.rounds.filter((r) => r.status === "solved").length;
    const failed = state.rounds.some((r) => r.status === "failed");
    return {
      status: failed ? "failed" : solved === state.rounds.length ? "completed" : "active",
      progress: solved / state.rounds.length,
    };
  },

  computeResult(state, { elapsedMs }): GameResult {
    let score = 0;
    let wrongTotal = 0;
    for (const r of state.rounds) {
      wrongTotal += r.wrong;
      if (r.status !== "solved") continue;
      score += 120 * uniqueLetters(r.answer) - r.wrong * 40;
    }
    score -= state.hintsUsed * 60;
    const overSec = Math.max(0, (elapsedMs - state.parTimeMs) / 1000);
    score -= overSec * 2;
    const base = state.rounds.reduce((s, r) => s + 120 * uniqueLetters(r.answer), 0);
    score = Math.round(clamp(score, base * 0.1, base));
    const avgWrong = wrongTotal / state.rounds.length;
    const stars = avgWrong <= 1 && state.hintsUsed === 0 ? 3 : avgWrong <= state.maxWrong / 2 ? 2 : 1;
    return {
      score,
      stars,
      perfect: wrongTotal === 0 && state.hintsUsed === 0,
      stats: { words: state.rounds.length, wrongGuesses: wrongTotal, hintsUsed: state.hintsUsed, timeMs: elapsedMs },
    };
  },

  getPlayerView(state) {
    return {
      ...state,
      rounds: state.rounds.map((r) => ({
        category: r.category,
        hint: r.clueRevealed ? r.hint : null,
        masked: maskAnswer(r.answer, r.guessed),
        answer: r.status === "active" ? null : r.answer,
        guessed: r.guessed,
        wrong: r.wrong,
        clueRevealed: r.clueRevealed,
        status: r.status,
        solvedBy: r.solvedBy,
      })),
    };
  },
});

export type HangmanView = Omit<HangmanState, "rounds"> & {
  rounds: Array<{
    category: string;
    hint: string | null;
    masked: string;
    answer: string | null;
    guessed: string[];
    wrong: number;
    clueRevealed: boolean;
    status: HangmanRound["status"];
    solvedBy: number | null;
  }>;
};
