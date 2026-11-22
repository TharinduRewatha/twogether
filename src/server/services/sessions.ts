/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  GAME SESSION SERVICE — the server-authoritative heart of the platform.
 * ─────────────────────────────────────────────────────────────────────────────
 * - Creates / resumes sessions (one active session per player-or-couple, level & mode).
 * - Applies every action through the game's pure engine (never trusts the client).
 * - Idempotent (client action ids) and race-safe (optimistic `version` check).
 * - Persists state after every accepted action → exact resume after any interruption.
 * - On completion: computes the result server-side and hands off to rewards.
 * The service is game-agnostic: it only talks to engines via the GameEngine contract.
 */
import { Types, type HydratedDocument } from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Challenge, type ChallengeDoc, CustomQuestion, Game, GameEvent, GameSession, Media, PlayerProgress, User, type GameSessionDoc } from "@/models";
import { GameRuleError, type GameEngine, type GameMode, type OptionServices } from "@/games/core/types";
import { randomSeed } from "@/games/core/rng";
import { requireEngine } from "@/games/registry";
import { AppError, badRequest, conflict, forbidden, notFound, oid, sameId, unprocessable } from "./errors";
import { getLevel, getPlayableGame } from "./catalog";
import { getActivePair } from "./couples";
import { notify } from "./notifications";
import { finalizeSession, type RewardSummary } from "./rewards";
import { bus } from "../realtime/bus";

/** idle gaps longer than this don't count towards play time */
export const IDLE_CAP_MS = 30_000;
const MAX_RETRIES = 4;

export const startSessionInput = z.object({
  gameSlug: z.string().regex(/^[a-z0-9-]{2,60}$/),
  levelNumber: z.coerce.number().int().min(1).max(999),
  mode: z.enum(["solo", "coop", "competitive", "async"]),
  options: z.record(z.string(), z.unknown()).optional(),
  challengeId: z.string().regex(/^[a-f0-9]{24}$/).optional(),
  /** start over instead of resuming an in-progress session */
  fresh: z.boolean().optional(),
});
export type StartSessionInput = z.infer<typeof startSessionInput>;

export const actionInput = z.object({
  actionId: z.string().min(8).max(64).regex(/^[A-Za-z0-9_-]+$/),
  action: z.unknown(),
  /** client's last seen version — informational, conflicts are resolved server-side */
  baseVersion: z.number().int().optional(),
});

export interface SessionPlayer {
  id: string;
  name: string;
  avatar: string | null;
}

export interface SessionDTO {
  id: string;
  gameSlug: string;
  gameName: string;
  levelNumber: number;
  levelTitle: string;
  totalLevels: number;
  mode: GameMode;
  status: GameSessionDoc["sessionStatus"];
  view: unknown;
  version: number;
  players: SessionPlayer[];
  myIndex: number;
  turn: number | null;
  progress: number;
  timing: { activeMs: number; firstActionAt: string | null; lastActionAt: string | null; wallClock: boolean; idleCapMs: number; serverNow: string };
  result: (GameSessionDoc["result"] & { rewards?: Record<string, RewardSummary> }) | null;
  challengeId: string | null;
  coupleId: string | null;
  optimistic: boolean;
}

/* ───────────────────────── helpers ───────────────────────── */

function optionServices(userId: string, coupleId: string | null, trusted?: Record<string, unknown>): OptionServices {
  return {
    userId,
    coupleId,
    trusted,
    async assertMediaAccess(mediaId) {
      const scope: Record<string, unknown>[] = [{ ownerId: oid(userId) }];
      if (coupleId) scope.push({ coupleId: oid(coupleId) });
      const ok = await Media.exists({ _id: oid(mediaId, "media id"), hidden: false, $or: scope });
      if (!ok) throw new GameRuleError("You can only use your own photos");
    },
    async listCoupleMediaIds(limit) {
      const scope: Record<string, unknown>[] = [{ ownerId: oid(userId) }];
      if (coupleId) scope.push({ coupleId: oid(coupleId) });
      const docs = await Media.find({ kind: "photo", hidden: false, $or: scope }).sort({ createdAt: -1 }).limit(limit).select("_id").lean();
      return docs.map((d) => String(d._id));
    },
    async listCustomQuestions(gameSlug) {
      if (!coupleId) return [];
      const docs = await CustomQuestion.find({ coupleId: oid(coupleId), gameSlug, hidden: false }).sort({ createdAt: 1 }).limit(30).lean();
      return docs.map((d) => ({ id: String(d._id), category: d.category, ask: d.ask, guess: d.guess, type: d.type, options: d.options ?? undefined }));
    },
  };
}

export function elapsedFor(engine: GameEngine, session: Pick<GameSessionDoc, "currentGameState" | "activeMs" | "firstActionAt" | "lastActionAt">, now: number) {
  if (engine.usesWallClock?.(session.currentGameState)) {
    return session.firstActionAt ? now - new Date(session.firstActionAt).getTime() : 0;
  }
  const gap = session.lastActionAt ? Math.min(now - new Date(session.lastActionAt).getTime(), IDLE_CAP_MS) : 0;
  return (session.activeMs ?? 0) + Math.max(0, gap);
}

async function loadPlayers(ids: Types.ObjectId[]): Promise<SessionPlayer[]> {
  const users = await User.find({ _id: { $in: ids } }).select("username avatar").lean();
  return ids.map((id) => {
    const u = users.find((x) => sameId(x._id, id));
    return { id: String(id), name: u?.username ?? "Player", avatar: u?.avatar ?? null };
  });
}

export async function toDTO(session: GameSessionDoc, viewerId: string, extra?: { players?: SessionPlayer[] }): Promise<SessionDTO> {
  const engine = requireEngine(session.gameSlug);
  const myIndex = session.players.findIndex((p) => sameId(p, viewerId));
  const [players, game, level] = await Promise.all([
    extra?.players ?? loadPlayers(session.players as Types.ObjectId[]),
    Game.findById(session.gameId).select("name totalLevels").lean(),
    getLevel(session.gameSlug, session.levelNumber, false).catch(() => null),
  ]);
  const status = engine.getStatus(session.currentGameState);
  return {
    id: String(session._id),
    gameSlug: session.gameSlug,
    gameName: game?.name ?? engine.meta.name,
    levelNumber: session.levelNumber,
    levelTitle: level?.title ?? `Level ${session.levelNumber}`,
    totalLevels: game?.totalLevels ?? engine.levels.length,
    mode: session.gameMode as GameMode,
    status: session.sessionStatus,
    view: engine.getPlayerView(session.currentGameState, Math.max(0, myIndex)),
    version: session.version,
    players,
    myIndex,
    turn: status.turn ?? null,
    progress: status.progress,
    timing: {
      activeMs: session.activeMs ?? 0,
      firstActionAt: session.firstActionAt ? new Date(session.firstActionAt).toISOString() : null,
      lastActionAt: session.lastActionAt ? new Date(session.lastActionAt).toISOString() : null,
      wallClock: Boolean(engine.usesWallClock?.(session.currentGameState)),
      idleCapMs: IDLE_CAP_MS,
      serverNow: new Date().toISOString(),
    },
    result: session.sessionStatus === "active" ? null : ((session.result as SessionDTO["result"]) ?? null),
    challengeId: session.challengeId ? String(session.challengeId) : null,
    coupleId: session.coupleId ? String(session.coupleId) : null,
    optimistic: Boolean(engine.optimistic),
  };
}

function wrapRule<T>(fn: () => T): T {
  try {
    return fn();
  } catch (err) {
    if (err instanceof GameRuleError) throw unprocessable(err.message);
    if (err instanceof z.ZodError) throw badRequest(err.issues.map((i) => i.message).join("; "));
    throw err;
  }
}

async function wrapRuleAsync<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof GameRuleError) throw unprocessable(err.message);
    if (err instanceof z.ZodError) throw badRequest(err.issues.map((i) => i.message).join("; "));
    throw err;
  }
}

/* ───────────────────────── start / resume ───────────────────────── */

export async function startSession(userId: string, raw: StartSessionInput): Promise<SessionDTO> {
  await connectDB();
  const input = startSessionInput.parse(raw);
  const me = await User.findById(oid(userId)).select("role coupleId username").lean();
  if (!me) throw notFound("User not found");
  const { game, engine } = await getPlayableGame(input.gameSlug, { allowDraft: me.role === "admin" });
  const level = await getLevel(game.gameSlug, input.levelNumber, me.role !== "admin");

  let mode = input.mode as GameMode;
  const enabled = (game.enabledModes as GameMode[]).filter((m) => engine.meta.supportedModes.includes(m));
  const pair = await getActivePair(userId);
  const coupleId = pair ? String(pair.couple._id) : null;

  // ── challenges fix the seed, the level and (for custom words) a trusted secret ──
  let challenge: HydratedDocument<ChallengeDoc> | null = null;
  let trusted: Record<string, unknown> | undefined;
  if (input.challengeId) {
    challenge = await Challenge.findById(oid(input.challengeId));
    if (!challenge || challenge.gameSlug !== game.gameSlug || challenge.levelNumber !== level.levelNumber) throw notFound("Challenge not found");
    const participant = challenge.assignedTo.some((a) => sameId(a, userId)) || (challenge.type === "duel" && sameId(challenge.createdBy, userId));
    if (!participant) throw forbidden("This challenge isn't for you");
    if (["completed", "declined", "expired"].includes(challenge.status) || challenge.expiresAt < new Date()) {
      throw conflict("This challenge is no longer open");
    }
    if (challenge.results.some((r) => sameId(r.userId, userId))) throw conflict("You've already played this challenge");
    if (challenge.type === "custom-word") trusted = { custom: challenge.challengeData?.custom };
    mode = challenge.type === "duel" || (challenge.type === "daily" && coupleId) ? "competitive" : "solo";
  } else {
    if (!enabled.includes(mode)) throw badRequest(`${engine.meta.name} doesn't support ${mode} mode`);
    if (me.role !== "admin") {
      const progress = await PlayerProgress.findOne({ userId: oid(userId), gameId: game._id }).select("unlockedLevels").lean();
      const unlocked = level.levelNumber === 1 || (progress?.unlockedLevels ?? []).includes(level.levelNumber);
      if (!unlocked) throw forbidden(`Complete level ${level.levelNumber - 1} first to unlock this level`);
    }
  }

  const needsPartner = mode === "coop" || mode === "async" || engine.meta.minPlayers > 1;
  if (needsPartner && !pair) throw badRequest("Pair with your partner to play this mode — invite them from the Couple page");
  const players = needsPartner ? [userId, pair!.partnerId] : [userId];

  const activeKey = challenge
    ? `ch:${challenge._id}:${userId}`
    : mode === "coop"
      ? `coop:${coupleId}:${game.gameSlug}:${level.levelNumber}`
      : mode === "async"
        ? `async:${coupleId}:${game.gameSlug}:${level.levelNumber}:${userId}`
        : `${mode}:${userId}:${game.gameSlug}:${level.levelNumber}`;

  // ── resume ──
  const existing = await GameSession.findOne({ activeKey }).lean<GameSessionDoc>();
  if (existing && !input.fresh) return toDTO(existing, userId);
  if (existing && input.fresh) {
    await GameSession.updateOne({ _id: existing._id, version: existing.version }, { $set: { sessionStatus: "abandoned" }, $unset: { activeKey: 1 } });
  }

  // ── create ──
  const options = await wrapRuleAsync(async () => {
    const parsed = engine.optionsSchema.parse(input.options ?? {});
    return engine.resolveOptions ? engine.resolveOptions(parsed, optionServices(userId, coupleId, trusted)) : parsed;
  });
  const seed = challenge?.challengeData?.seed ?? randomSeed();
  const config = engine.configSchema.parse(level.configuration);
  const state =
    level.initialGameState ??
    wrapRule(() => engine.createInitialState({ seed, mode, players, level: { levelNumber: level.levelNumber, config }, options }));
  const status = engine.getStatus(state);

  let created: GameSessionDoc;
  try {
    const doc = await GameSession.create({
      gameId: game._id,
      gameSlug: game.gameSlug,
      levelId: level._id,
      levelNumber: level.levelNumber,
      coupleId: pair?.couple._id ?? null,
      createdBy: userId,
      players,
      gameMode: mode,
      currentGameState: state,
      currentPlayerTurn: status.turn ?? null,
      progress: status.progress,
      seed,
      options,
      activeKey,
      challengeId: challenge?._id ?? null,
    });
    created = doc.toObject() as GameSessionDoc;
  } catch (err) {
    if ((err as { code?: number }).code === 11000) {
      // another request (e.g. the partner) created it at the same moment → resume that one
      const winner = await GameSession.findOne({ activeKey }).lean<GameSessionDoc>();
      if (winner) return toDTO(winner, userId);
    }
    throw err;
  }

  await Promise.all([
    Game.updateOne({ _id: game._id }, { $inc: { playCount: 1 } }),
    User.updateOne({ _id: userId }, { $inc: { gamesPlayed: 1 } }),
    PlayerProgress.updateOne(
      { userId: oid(userId), gameId: game._id },
      {
        $setOnInsert: { gameSlug: game.gameSlug, coupleId: pair?.couple._id ?? null, unlockedLevels: [1], completedLevels: [], bestScores: {}, currentLevel: 1 },
        $inc: { timesPlayed: 1 },
        $set: { lastPlayedAt: new Date() },
      },
      { upsert: true },
    ),
    challenge && challenge.status === "pending" ? Challenge.updateOne({ _id: challenge._id }, { $set: { status: "active" } }) : null,
  ]);

  if (pair && (mode === "coop" || mode === "async") && !challenge) {
    const waitingForPartner = status.waitingFor?.includes(1);
    await notify(pair.partnerId, {
      type: mode === "coop" ? "coop_invite" : "turn",
      title:
        mode === "coop"
          ? `${me.username} started ${game.name} (level ${level.levelNumber}) — join in!`
          : `${me.username} started ${game.name} level ${level.levelNumber}`,
      body: waitingForPartner ? "It's your turn." : mode === "async" ? "You'll be notified when it's your turn." : "Jump in and play together in real time.",
      link: `/play/${created._id}`,
    });
  }
  bus.toCouple(coupleId ?? "", "presence:activity", { userId, gameSlug: game.gameSlug, sessionId: String(created._id) });
  return toDTO(created, userId);
}

/* ───────────────────────── read ───────────────────────── */

export async function getSessionForUser(sessionId: string, userId: string): Promise<GameSessionDoc> {
  await connectDB();
  const session = await GameSession.findById(oid(sessionId, "session id")).lean<GameSessionDoc>();
  if (!session) throw notFound("Game session not found");
  if (!session.players.some((p) => sameId(p, userId))) throw forbidden("This game session belongs to someone else");
  return session;
}

export async function getSessionDTO(sessionId: string, userId: string) {
  return toDTO(await getSessionForUser(sessionId, userId), userId);
}

/* ───────────────────────── actions ───────────────────────── */

export interface ActionOutcome {
  dto: SessionDTO;
  duplicate: boolean;
  finished: boolean;
}

export async function applySessionAction(sessionId: string, userId: string, rawInput: unknown): Promise<ActionOutcome> {
  await connectDB();
  const { actionId, action: rawAction } = actionInput.parse(rawInput);

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const session = await getSessionForUser(sessionId, userId);
    if (session.processedActionIds?.includes(actionId)) {
      return { dto: await toDTO(session, userId), duplicate: true, finished: session.sessionStatus !== "active" };
    }
    if (session.sessionStatus !== "active") throw conflict("This game has already finished");

    const engine = requireEngine(session.gameSlug);
    const action = wrapRule(() => engine.actionSchema.parse(rawAction));
    const actor = { playerId: userId, index: session.players.findIndex((p) => sameId(p, userId)) };
    const now = Date.now();
    const elapsedMs = elapsedFor(engine, session, now);
    const nextState = wrapRule(() => engine.applyAction(session.currentGameState, action, actor, { now, elapsedMs }));
    const status = engine.getStatus(nextState, { now, elapsedMs });
    const finished = status.status !== "active";

    const set: Record<string, unknown> = {
      currentGameState: nextState,
      currentPlayerTurn: status.turn ?? null,
      progress: status.progress,
      activeMs: engine.usesWallClock?.(nextState) ? elapsedMs : elapsedMs,
      lastActionAt: new Date(now),
      lastPlayedAt: new Date(now),
    };
    if (!session.firstActionAt) set.firstActionAt = new Date(now);
    const update: Record<string, unknown> = {
      $set: set,
      $inc: { version: 1 },
      $push: { processedActionIds: { $each: [actionId], $slice: -50 } },
    };
    if (finished) {
      const result = engine.computeResult(nextState, { now, elapsedMs });
      set.sessionStatus = status.status;
      set.completedAt = new Date(now);
      set.result = { ...result, xpAwarded: 0 };
      update.$unset = { activeKey: 1 };
    }

    const saved = await GameSession.findOneAndUpdate({ _id: session._id, version: session.version, sessionStatus: "active" }, update, {
      new: true,
    }).lean<GameSessionDoc>();
    if (!saved) continue; // someone else (usually the partner) moved first → reload & re-apply

    GameEvent.create({
      sessionId: session._id,
      playerId: userId,
      eventType: finished ? `action:${status.status}` : "action",
      eventData: { actionId, action },
      version: saved.version,
    }).catch((e) => console.error("[events] failed to log", e));

    let finalDoc = saved;
    if (finished) finalDoc = await finalizeSession(saved, engine);
    await broadcastSession(finalDoc, userId);
    await handleTurnHandoff(session, finalDoc, status.waitingFor ?? [], userId);
    return { dto: await toDTO(finalDoc, userId), duplicate: false, finished };
  }
  throw new AppError(409, "busy", "The game is busy — please try again");
}

/** Push the new state to every player (each gets their own redacted view). */
export async function broadcastSession(session: GameSessionDoc, actorId: string) {
  const players = await loadPlayers(session.players as Types.ObjectId[]);
  for (const p of session.players) {
    const dto = await toDTO(session, String(p), { players });
    bus.toUser(String(p), "session:update", { sessionId: String(session._id), actorId, dto });
  }
  if (session.challengeId && session.coupleId) {
    bus.toCouple(String(session.coupleId), "challenge:progress", {
      challengeId: String(session.challengeId),
      userId: actorId,
      progress: session.progress,
      status: session.sessionStatus,
    });
  }
}

async function handleTurnHandoff(before: GameSessionDoc, after: GameSessionDoc, waitingFor: number[], actorId: string) {
  if (after.sessionStatus !== "active" || after.gameMode !== "async") return;
  const prevTurn = before.currentPlayerTurn;
  const nextTurn = after.currentPlayerTurn;
  if (nextTurn === null || nextTurn === undefined || nextTurn === prevTurn) return;
  const target = after.players[nextTurn];
  if (!target || sameId(target, actorId) || !waitingFor.includes(nextTurn)) return;
  const [actor, game] = await Promise.all([User.findById(actorId).select("username").lean(), Game.findById(after.gameId).select("name").lean()]);
  await notify(target, {
    type: "turn",
    title: `Your turn! ${actor?.username ?? "Your partner"} is waiting in ${game?.name ?? "a game"}`,
    body: `Level ${after.levelNumber}`,
    link: `/play/${after._id}`,
  });
}

/* ───────────────────────── lists & management ───────────────────────── */

export async function listActiveSessions(userId: string, limit = 12) {
  await connectDB();
  const sessions = await GameSession.find({ players: oid(userId), sessionStatus: "active" })
    .sort({ lastPlayedAt: -1 })
    .limit(limit)
    .select("gameSlug gameId levelNumber gameMode progress lastPlayedAt currentPlayerTurn players challengeId")
    .lean();
  const games = await Game.find({ _id: { $in: sessions.map((s) => s.gameId) } }).select("name thumbnail accent").lean();
  return sessions.map((s) => {
    const g = games.find((x) => sameId(x._id, s.gameId));
    const myIndex = s.players.findIndex((p) => sameId(p, userId));
    return {
      id: String(s._id),
      gameSlug: s.gameSlug,
      gameName: g?.name ?? s.gameSlug,
      thumbnail: g?.thumbnail ?? "",
      accent: g?.accent ?? "",
      levelNumber: s.levelNumber,
      mode: s.gameMode,
      progress: s.progress ?? 0,
      lastPlayedAt: s.lastPlayedAt,
      myTurn: s.currentPlayerTurn === null || s.currentPlayerTurn === undefined ? null : s.currentPlayerTurn === myIndex,
      challengeId: s.challengeId ? String(s.challengeId) : null,
    };
  });
}

export async function abandonSession(sessionId: string, userId: string) {
  const session = await getSessionForUser(sessionId, userId);
  if (session.sessionStatus !== "active") return;
  if (session.challengeId) throw badRequest("Challenge games can't be abandoned — finish them to record a score");
  await GameSession.updateOne({ _id: session._id, sessionStatus: "active" }, { $set: { sessionStatus: "abandoned" }, $unset: { activeKey: 1 } });
  const doc = await GameSession.findById(session._id).lean<GameSessionDoc>();
  if (doc) await broadcastSession(doc, userId);
}
