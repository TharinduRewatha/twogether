/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  THE GAME MODULE CONTRACT
 * ─────────────────────────────────────────────────────────────────────────────
 * Every game on the platform is an independent module that implements
 * `GameEngine` (pure, server-authoritative logic, shared by server & browser)
 * and `GameClientModule` (React rendering). The core platform (sessions,
 * persistence, multiplayer, XP, achievements, notifications…) never contains
 * game-specific code: it only talks to games through these interfaces.
 *
 * See docs/ADDING_NEW_GAMES.md for a step-by-step guide.
 */
import type { z } from "zod";

export type GameMode = "solo" | "coop" | "competitive" | "async";

export const GAME_MODES: GameMode[] = ["solo", "coop", "competitive", "async"];

export const GAME_CATEGORIES = [
  "puzzle",
  "brain",
  "memory",
  "romantic",
  "competitive",
  "cooperative",
] as const;
export type GameCategory = (typeof GAME_CATEGORIES)[number] | (string & {});

export type Difficulty = "easy" | "medium" | "hard" | "expert";

/** Static metadata shipped with the module. Copied to MongoDB by the seed / admin "install" action. */
export interface GameMeta {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  /** Path under /public or an absolute URL */
  thumbnail: string;
  categories: GameCategory[];
  difficulty: Difficulty;
  supportedModes: GameMode[];
  /** Minimum players a session needs (2 for partner-only games) */
  minPlayers: 1 | 2;
  /** Tailwind gradient classes used for cards */
  accent: string;
  howToPlay: string[];
  /** Long-form, unique SEO copy for the public game page */
  seo: { title: string; description: string; body: string[] };
  /** Whether the public game page offers a guest playable preview of level 1 */
  previewable: boolean;
  /** Whether the game uses server timers (time limits) — informational for UI */
  timed?: boolean;
}

export interface LevelRewards {
  /** XP for the first completion */
  xp: number;
  /** Extra XP for a perfect (3-star, no hints) run */
  perfectBonus: number;
}

/** A level definition as stored in MongoDB (`levels` collection). */
export interface LevelDefinition<C = unknown> {
  levelNumber: number;
  title: string;
  difficulty: Difficulty;
  config: C;
  rewards: LevelRewards;
}

export interface Actor {
  /** user id of the player performing the action */
  playerId: string;
  /** index of the player inside `session.players` */
  index: number;
}

export interface EngineContext<C = unknown, O = unknown> {
  /** deterministic seed: same seed + same level ⇒ same initial state */
  seed: string;
  mode: GameMode;
  /** user ids participating, in seat order */
  players: string[];
  level: { levelNumber: number; config: C };
  /** options resolved & validated on the server (image, theme, custom words…) */
  options: O;
}

export interface ApplyContext {
  /** server timestamp in ms */
  now: number;
  /** active play time accumulated so far (idle gaps capped) */
  elapsedMs: number;
}

export type SessionStatus = "active" | "completed" | "failed";

export interface StatusInfo {
  status: SessionStatus;
  /** 0..1 completion estimate — shown to partners in competitive mode */
  progress: number;
  /** In turn-based modes: index of the player who must act next */
  turn?: number | null;
  /** Players the game is waiting for (async hand-offs → notifications) */
  waitingFor?: number[];
}

export interface GameResult {
  score: number;
  /** 0..3 */
  stars: number;
  perfect: boolean;
  /** free-form stats shown on the completion screen (moves, timeMs…) */
  stats: Record<string, number>;
  /** optional per-player scores for multi-player results */
  playerScores?: Record<string, number>;
}

/** Thrown by engines for illegal actions. Message is safe to show to users. */
export class GameRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GameRuleError";
  }
}

/** Server-side services an engine may use while resolving options. Injected by the platform. */
export interface OptionServices {
  userId: string;
  coupleId: string | null;
  /** throws unless the media belongs to this user/couple */
  assertMediaAccess(mediaId: string): Promise<void>;
  /** couple's photo library (most recent first) */
  listCoupleMediaIds(limit: number): Promise<string[]>;
  /** couple-defined custom questions for a game */
  listCustomQuestions(gameSlug: string): Promise<Array<Record<string, unknown>>>;
  /** trusted data attached by the platform (e.g. a partner-authored secret phrase) */
  trusted?: Record<string, unknown>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- heterogeneous registry of engines
export interface GameEngine<C = any, S = any, A = any, O = any> {
  slug: string;
  meta: GameMeta;
  /** Zod schemas validate admin-edited configuration, player options and every action */
  configSchema: z.ZodType<C>;
  optionsSchema: z.ZodType<O>;
  actionSchema: z.ZodType<A>;
  /** The 10 (or more) initial levels seeded into MongoDB */
  levels: LevelDefinition<C>[];

  /** Optional async hook: validate/enrich player options using platform services */
  resolveOptions?(raw: O, services: OptionServices): Promise<O>;

  createInitialState(ctx: EngineContext<C, O>): S;
  /** Pure reducer. MUST NOT mutate `state`. Throw GameRuleError on illegal actions. */
  applyAction(state: S, action: A, actor: Actor, ctx: ApplyContext): S;
  getStatus(state: S, ctx?: ApplyContext): StatusInfo;
  computeResult(state: S, ctx: ApplyContext): GameResult;
  /** Redact secrets for a viewer (hidden words, face-down cards, partner answers…) */
  getPlayerView(state: S, viewerIndex: number): unknown;
  /**
   * Optional: whether the browser may predict the next state locally for snappy UI.
   * Only safe for games whose player view equals the full state.
   */
  optimistic?: boolean;
  /**
   * Optional: return true when the level is timed. The platform then measures
   * real wall-clock time since the first action instead of "active" time with
   * idle gaps capped (so a timer can't be paused by idling).
   */
  usesWallClock?(state: S): boolean;
}

/** Convenience helper with good inference for module authors. */
export function defineGame<C, S, A, O>(engine: GameEngine<C, S, A, O>): GameEngine<C, S, A, O> {
  return engine;
}
