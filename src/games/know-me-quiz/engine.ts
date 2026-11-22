import { z } from "zod";
import { defineGame, GameRuleError, type GameResult, type StatusInfo } from "../core/types";
import { fuzzyMatch } from "../core/scoring";
import { quizLevels } from "./levels";
import { knowMeMeta } from "./meta";

export const QUIZ_CATEGORIES = [
  "Favorite things",
  "Childhood memories",
  "Travel dreams",
  "Food preferences",
  "Personality",
  "Romantic preferences",
  "Relationship memories",
  "Future goals",
] as const;

export const quizQuestionSchema = z
  .object({
    id: z.string().trim().min(1).max(40),
    category: z.string().trim().min(1).max(40),
    /** asked to the person answering about themselves */
    ask: z.string().trim().min(3).max(200),
    /** asked to the partner who guesses; `{name}` is replaced with the subject's name */
    guess: z.string().trim().min(3).max(200),
    type: z.enum(["choice", "text"]),
    options: z.array(z.string().trim().min(1).max(80)).min(2).max(6).optional(),
  })
  .refine((q) => q.type === "text" || (q.options?.length ?? 0) >= 2, "Choice questions need at least 2 options");
export type QuizQuestion = z.infer<typeof quizQuestionSchema>;

export const quizConfigSchema = z.object({
  questions: z.array(quizQuestionSchema).min(1).max(30),
});
export type QuizConfig = z.infer<typeof quizConfigSchema>;

export const quizOptionsSchema = z.object({
  useCustom: z.boolean().optional(),
  customQuestions: z.array(quizQuestionSchema).optional(),
});
export type QuizOptions = z.infer<typeof quizOptionsSchema>;

export const quizActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("answer"), qid: z.string().max(40), value: z.string().trim().min(1).max(200) }),
  z.object({ type: z.literal("submit") }),
]);
export type QuizAction = z.infer<typeof quizActionSchema>;

export type QuizPhase = "answering" | "guessing" | "revealed";

export interface QuizState {
  questions: QuizQuestion[];
  phase: QuizPhase;
  /** subject's true answers */
  answers: Record<string, string>;
  /** guesser's guesses */
  guesses: Record<string, string>;
  matches: Record<string, boolean> | null;
}

export const SUBJECT = 0;
export const GUESSER = 1;

function compare(q: QuizQuestion, answer: string, guess: string) {
  if (q.type === "choice") return answer.trim().toLowerCase() === guess.trim().toLowerCase();
  return fuzzyMatch(answer, guess);
}

export const knowMeQuiz = defineGame<QuizConfig, QuizState, QuizAction, QuizOptions>({
  slug: "know-me-quiz",
  meta: knowMeMeta,
  configSchema: quizConfigSchema,
  optionsSchema: quizOptionsSchema,
  actionSchema: quizActionSchema,
  levels: quizLevels,

  async resolveOptions(raw, services) {
    if (!raw?.useCustom) return {};
    const custom = await services.listCustomQuestions("know-me-quiz");
    const parsed = custom
      .map((q) => quizQuestionSchema.safeParse(q))
      .filter((r) => r.success)
      .map((r) => r.data!);
    if (parsed.length < 3) throw new GameRuleError("Create at least 3 custom questions first");
    return { useCustom: true, customQuestions: parsed.slice(0, 15) };
  },

  createInitialState({ level, options, players }) {
    if (players.length < 2) throw new GameRuleError("This game needs your partner — invite them first!");
    const questions = options?.customQuestions?.length ? options.customQuestions : level.config.questions;
    return { questions, phase: "answering", answers: {}, guesses: {}, matches: null };
  },

  applyAction(state, action, actor) {
    if (state.phase === "revealed") throw new GameRuleError("This quiz is finished");
    const expected = state.phase === "answering" ? SUBJECT : GUESSER;
    if (actor.index !== expected) {
      throw new GameRuleError(state.phase === "answering" ? "Your partner is answering first" : "It's your partner's turn to guess");
    }
    const key = state.phase === "answering" ? "answers" : "guesses";
    if (action.type === "answer") {
      const q = state.questions.find((x) => x.id === action.qid);
      if (!q) throw new GameRuleError("Unknown question");
      if (q.type === "choice" && !q.options!.some((o) => o.toLowerCase() === action.value.toLowerCase())) {
        throw new GameRuleError("Pick one of the options");
      }
      return { ...state, [key]: { ...state[key], [q.id]: action.value } };
    }
    // submit
    const missing = state.questions.filter((q) => !state[key][q.id]);
    if (missing.length) throw new GameRuleError(`Answer all questions first (${missing.length} left)`);
    if (state.phase === "answering") return { ...state, phase: "guessing" };
    const matches: Record<string, boolean> = {};
    for (const q of state.questions) matches[q.id] = compare(q, state.answers[q.id], state.guesses[q.id]);
    return { ...state, phase: "revealed", matches };
  },

  getStatus(state): StatusInfo {
    const total = state.questions.length;
    if (state.phase === "revealed") return { status: "completed", progress: 1, turn: null, waitingFor: [] };
    const answered = Object.keys(state.phase === "answering" ? state.answers : state.guesses).length;
    const phaseOffset = state.phase === "answering" ? 0 : 0.5;
    const who = state.phase === "answering" ? SUBJECT : GUESSER;
    return { status: "active", progress: phaseOffset + (answered / total) * 0.5, turn: who, waitingFor: [who] };
  },

  computeResult(state, { elapsedMs }): GameResult {
    const total = state.questions.length;
    const correct = Object.values(state.matches ?? {}).filter(Boolean).length;
    const percent = Math.round((correct / total) * 100);
    return {
      score: correct * 100 + (percent === 100 ? 200 : 0),
      stars: percent >= 80 ? 3 : percent >= 50 ? 2 : 1,
      perfect: percent === 100,
      stats: { correct, total, compatibility: percent, timeMs: elapsedMs },
    };
  },

  getPlayerView(state, viewerIndex) {
    if (state.phase === "revealed") return state;
    // The guesser must never see the subject's answers before the reveal, and
    // the subject should not see guesses in progress.
    return {
      ...state,
      answers: viewerIndex === SUBJECT ? state.answers : {},
      guesses: viewerIndex === GUESSER ? state.guesses : {},
      answeredCount: Object.keys(state.answers).length,
    };
  },
});
