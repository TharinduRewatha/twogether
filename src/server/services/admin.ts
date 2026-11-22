import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Couple, CustomQuestion, Game, GameCategory, GameSession, Level, Media, Message, Report, User, type GameDoc } from "@/models";
import { getEngine, listEngines } from "@/games/registry";
import { GAME_MODES, type GameMode } from "@/games/core/types";
import { badRequest, notFound, oid } from "./errors";
import { installModule, refreshLevelCount, toSummary, validateLevelConfig } from "./catalog";

/* ───────── games ───────── */

export async function adminListGames() {
  await connectDB();
  const games = await Game.find().sort({ order: 1 }).lean<GameDoc[]>();
  const installed = new Set(games.map((g) => g.gameSlug));
  return {
    games: games.map((g) => ({
      ...toSummary(g),
      enabledModes: g.enabledModes,
      supportedModes: getEngine(g.gameSlug)?.meta.supportedModes ?? [],
      isActive: g.isActive,
      playCount: g.playCount ?? 0,
      updatedAt: g.updatedAt,
    })),
    /** registered code modules not yet added to the database */
    available: listEngines()
      .filter((e) => !installed.has(e.slug))
      .map((e) => ({ slug: e.slug, name: e.meta.name, levels: e.levels.length })),
  };
}

export async function adminInstallGame(slug: string) {
  const engine = getEngine(slug);
  if (!engine) throw notFound(`No code module is registered for "${slug}". Create it under src/games and add it to the registry first.`);
  const max = await Game.findOne().sort({ order: -1 }).select("order").lean();
  return installModule(engine, { publish: false, order: (max?.order ?? 0) + 1 });
}

export const gameUpdateInput = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  tagline: z.string().trim().max(160).optional(),
  description: z.string().trim().min(10).max(1000).optional(),
  thumbnail: z.string().trim().max(300).regex(/^(\/[\w\-./]+|https:\/\/[\w\-./%?=&]+)$/).optional(),
  category: z.array(z.string().regex(/^[a-z0-9-]+$/)).max(8).optional(),
  difficulty: z.enum(["easy", "medium", "hard", "expert"]).optional(),
  enabledModes: z.array(z.enum(GAME_MODES as [GameMode, ...GameMode[]])).min(1).optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  isActive: z.boolean().optional(),
  order: z.number().int().min(0).max(10000).optional(),
  accent: z.string().max(120).optional(),
  howToPlay: z.array(z.string().trim().min(1).max(200)).max(12).optional(),
  seo: z.object({ title: z.string().max(120), description: z.string().max(300), body: z.array(z.string().max(2000)).max(10) }).optional(),
});

export async function adminUpdateGame(slug: string, raw: unknown) {
  await connectDB();
  const input = gameUpdateInput.parse(raw);
  const engine = getEngine(slug);
  if (input.enabledModes && engine) {
    const bad = input.enabledModes.filter((m) => !engine.meta.supportedModes.includes(m));
    if (bad.length) throw badRequest(`This game's module doesn't support: ${bad.join(", ")}`);
  }
  if (input.status === "published") {
    if (!engine) throw badRequest("Can't publish: no code module is registered for this game");
    const levels = await Level.countDocuments({ gameSlug: slug, isPublished: true });
    if (!levels) throw badRequest("Can't publish a game without at least one published level");
  }
  const res = await Game.updateOne({ gameSlug: slug }, { $set: input });
  if (!res.matchedCount) throw notFound("Game not found");
}

export async function adminReorder(slugs: string[]) {
  await connectDB();
  const list = z.array(z.string().regex(/^[a-z0-9-]+$/)).max(200).parse(slugs);
  await Promise.all(list.map((slug, i) => Game.updateOne({ gameSlug: slug }, { $set: { order: i + 1 } })));
}

/* ───────── levels ───────── */

export async function adminListLevels(slug: string) {
  await connectDB();
  return Level.find({ gameSlug: slug }).sort({ levelNumber: 1 }).lean();
}

export const levelInput = z.object({
  levelNumber: z.number().int().min(1).max(999).optional(),
  title: z.string().trim().max(80).optional(),
  difficulty: z.enum(["easy", "medium", "hard", "expert"]).optional(),
  configuration: z.unknown().optional(),
  rewards: z.object({ xp: z.number().int().min(0).max(10000), perfectBonus: z.number().int().min(0).max(10000) }).optional(),
  isPublished: z.boolean().optional(),
});

export async function adminCreateLevel(slug: string, raw: unknown) {
  await connectDB();
  const input = levelInput.parse(raw);
  const game = await Game.findOne({ gameSlug: slug }).lean();
  const engine = getEngine(slug);
  if (!game || !engine) throw notFound("Game or module not found");
  const last = await Level.findOne({ gameId: game._id }).sort({ levelNumber: -1 }).lean();
  const levelNumber = input.levelNumber ?? (last?.levelNumber ?? 0) + 1;
  // default to a copy of the last level's config so admins start from something valid
  const configuration = validateLevelConfig(engine, input.configuration ?? last?.configuration ?? engine.levels[0]?.config);
  if (await Level.exists({ gameId: game._id, levelNumber })) throw badRequest(`Level ${levelNumber} already exists`);
  const doc = await Level.create({
    gameId: game._id,
    gameSlug: slug,
    levelNumber,
    title: input.title ?? `Level ${levelNumber}`,
    difficulty: input.difficulty ?? last?.difficulty ?? "medium",
    configuration,
    rewards: input.rewards ?? last?.rewards ?? { xp: 50, perfectBonus: 20 },
    isPublished: input.isPublished ?? false,
  });
  await refreshLevelCount(slug);
  return doc.toObject();
}

export async function adminUpdateLevel(levelId: string, raw: unknown) {
  await connectDB();
  const input = levelInput.parse(raw);
  const level = await Level.findById(oid(levelId)).lean();
  if (!level) throw notFound("Level not found");
  const engine = getEngine(level.gameSlug);
  if (!engine) throw badRequest("No module registered for this game");
  const set: Record<string, unknown> = {};
  if (input.title !== undefined) set.title = input.title;
  if (input.difficulty) set.difficulty = input.difficulty;
  if (input.rewards) set.rewards = input.rewards;
  if (input.isPublished !== undefined) set.isPublished = input.isPublished;
  if (input.configuration !== undefined) set.configuration = validateLevelConfig(engine, input.configuration);
  await Level.updateOne({ _id: level._id }, { $set: set });
  await refreshLevelCount(level.gameSlug);
  return Level.findById(level._id).lean();
}

export async function adminDeleteLevel(levelId: string) {
  await connectDB();
  const level = await Level.findById(oid(levelId)).lean();
  if (!level) throw notFound("Level not found");
  if (await GameSession.exists({ levelId: level._id, sessionStatus: "active" })) {
    throw badRequest("Players have this level in progress — unpublish it instead of deleting");
  }
  await Level.deleteOne({ _id: level._id });
  await refreshLevelCount(level.gameSlug);
}

/** Validates a configuration without saving (live feedback in the editor). */
export function adminValidateConfig(slug: string, config: unknown) {
  const engine = getEngine(slug);
  if (!engine) throw notFound("Module not found");
  const parsed = engine.configSchema.safeParse(config);
  if (parsed.success) {
    // smoke-test: the engine must be able to build a starting state from it
    try {
      engine.createInitialState({ seed: "validate", mode: "solo", players: ["a", "b"].slice(0, engine.meta.minPlayers), level: { levelNumber: 1, config: parsed.data }, options: engine.optionsSchema.parse({}) });
    } catch (e) {
      return { ok: false, issues: [{ path: "config", message: (e as Error).message }] };
    }
    return { ok: true, issues: [] };
  }
  return { ok: false, issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) };
}

/* ───────── categories ───────── */

export const categoryInput = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,40}$/),
  name: z.string().trim().min(2).max(40),
  description: z.string().trim().max(200).default(""),
  order: z.number().int().min(0).max(1000).default(100),
});

export async function adminUpsertCategory(raw: unknown) {
  await connectDB();
  const c = categoryInput.parse(raw);
  await GameCategory.updateOne({ slug: c.slug }, { $set: c }, { upsert: true });
}

export async function adminDeleteCategory(slug: string) {
  await connectDB();
  await GameCategory.deleteOne({ slug });
  await Game.updateMany({ category: slug }, { $pull: { category: slug } });
}

/* ───────── users, moderation, stats ───────── */

export async function adminListUsers(q?: string, page = 1) {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (q) {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").slice(0, 60);
    filter.$or = [{ email: { $regex: safe, $options: "i" } }, { username: { $regex: safe, $options: "i" } }];
  }
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * 25).limit(25).select("username email role disabled xp createdAt lastLogin coupleId provider emailVerified").lean(),
    User.countDocuments(filter),
  ]);
  return { users: users.map((u) => ({ ...u, id: String(u._id) })), total, page, pages: Math.ceil(total / 25) };
}

export async function adminUpdateUser(actorId: string, userId: string, raw: unknown) {
  await connectDB();
  const input = z.object({ disabled: z.boolean().optional(), role: z.enum(["user", "admin"]).optional() }).parse(raw);
  if (userId === actorId && (input.disabled || input.role === "user")) throw badRequest("You can't disable or demote yourself");
  await User.updateOne({ _id: oid(userId) }, { $set: input });
}

export async function adminListReports(status = "open") {
  await connectDB();
  const reports = await Report.find({ status: String(status) }).sort({ createdAt: -1 }).limit(100).lean();
  const users = await User.find({ _id: { $in: reports.flatMap((r) => [r.reporterId, r.targetUserId]).filter(Boolean) } }).select("username email").lean();
  return reports.map((r) => ({
    ...r,
    id: String(r._id),
    reporter: users.find((u) => String(u._id) === String(r.reporterId))?.username ?? "?",
    targetUser: users.find((u) => String(u._id) === String(r.targetUserId))?.email ?? null,
  }));
}

export async function adminResolveReport(reportId: string, raw: unknown) {
  await connectDB();
  const input = z
    .object({ action: z.enum(["dismiss", "hide-content", "disable-user"]), note: z.string().max(500).default("") })
    .parse(raw);
  const report = await Report.findById(oid(reportId));
  if (!report) throw notFound("Report not found");
  if (input.action === "hide-content") {
    const models: Record<string, { updateOne: (f: object, u: object) => Promise<unknown> }> = { message: Message, media: Media, question: CustomQuestion };
    await models[report.targetType]?.updateOne({ _id: report.targetId }, { $set: { hidden: true } });
  }
  if (input.action === "disable-user" && report.targetUserId) await User.updateOne({ _id: report.targetUserId }, { $set: { disabled: true } });
  report.status = input.action === "dismiss" ? "dismissed" : "resolved";
  report.resolution = `${input.action}${input.note ? `: ${input.note}` : ""}`;
  report.resolvedAt = new Date();
  await report.save();
}

export async function adminStats() {
  await connectDB();
  const dayAgo = new Date(Date.now() - 86400_000);
  const weekAgo = new Date(Date.now() - 7 * 86400_000);
  const [users, couples, sessions, completed, active24h, newUsers7d, openReports, perGame] = await Promise.all([
    User.countDocuments(),
    Couple.countDocuments({ status: "active" }),
    GameSession.countDocuments(),
    GameSession.countDocuments({ sessionStatus: "completed" }),
    User.countDocuments({ lastLogin: { $gte: dayAgo } }),
    User.countDocuments({ createdAt: { $gte: weekAgo } }),
    Report.countDocuments({ status: "open" }),
    GameSession.aggregate<{ _id: string; sessions: number; completed: number }>([
      { $group: { _id: "$gameSlug", sessions: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ["$sessionStatus", "completed"] }, 1, 0] } } } },
      { $sort: { sessions: -1 } },
    ]),
  ]);
  return { users, couples, sessions, completed, active24h, newUsers7d, openReports, perGame };
}
