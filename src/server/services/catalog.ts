import { connectDB } from "@/lib/db";
import { Game, GameCategory, Level, type GameDoc, type LevelDoc } from "@/models";
import { getEngine, listEngines } from "@/games/registry";
import type { GameEngine, GameMode } from "@/games/core/types";
import { badRequest, notFound } from "./errors";

export interface GameSummary {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  thumbnail: string;
  categories: string[];
  difficulty: string;
  modes: GameMode[];
  totalLevels: number;
  accent: string;
  minPlayers: number;
  previewable: boolean;
  status: string;
  order: number;
  hasModule: boolean;
}

export function toSummary(g: GameDoc): GameSummary {
  const engine = getEngine(g.gameSlug);
  const supported = (engine?.meta.supportedModes ?? []) as GameMode[];
  return {
    id: String(g._id),
    slug: g.gameSlug,
    name: g.name,
    tagline: g.tagline ?? "",
    description: g.description,
    thumbnail: g.thumbnail,
    categories: g.category ?? [],
    difficulty: g.difficulty ?? "medium",
    modes: (g.enabledModes as GameMode[]).filter((m) => supported.includes(m)),
    totalLevels: g.totalLevels ?? 0,
    accent: g.accent ?? "",
    minPlayers: g.minPlayers ?? 1,
    previewable: Boolean(g.previewable && engine?.meta.previewable),
    status: g.status,
    order: g.order ?? 100,
    hasModule: Boolean(engine),
  };
}

/**
 * Dynamic game discovery: games come from MongoDB (admin-controlled metadata &
 * publish state) but are only listed if a code module is registered for them.
 */
export async function listPublishedGames(): Promise<GameSummary[]> {
  await connectDB();
  const games = await Game.find({ status: "published", isActive: true }).sort({ order: 1, name: 1 }).lean<GameDoc[]>();
  return games.filter((g) => getEngine(g.gameSlug)).map(toSummary);
}

/** Fallback for public pages when the database is unreachable at build time. */
export function registryFallbackGames(): GameSummary[] {
  return listEngines().map((e, i) => ({
    id: e.slug,
    slug: e.slug,
    name: e.meta.name,
    tagline: e.meta.tagline,
    description: e.meta.description,
    thumbnail: e.meta.thumbnail,
    categories: e.meta.categories as string[],
    difficulty: e.meta.difficulty,
    modes: e.meta.supportedModes,
    totalLevels: e.levels.length,
    accent: e.meta.accent,
    minPlayers: e.meta.minPlayers,
    previewable: e.meta.previewable,
    status: "published",
    order: i,
    hasModule: true,
  }));
}

export async function listPublishedGamesSafe(): Promise<GameSummary[]> {
  if (!process.env.MONGODB_URI) return registryFallbackGames();
  try {
    return await listPublishedGames();
  } catch (err) {
    console.error("[catalog] falling back to registry metadata:", (err as Error).message);
    return registryFallbackGames();
  }
}

export async function listCategories() {
  await connectDB();
  return GameCategory.find().sort({ order: 1 }).lean();
}

export async function getPlayableGame(slug: string, opts: { allowDraft?: boolean } = {}) {
  await connectDB();
  const game = await Game.findOne({ gameSlug: String(slug) }).lean<GameDoc>();
  if (!game || !game.isActive || (game.status !== "published" && !opts.allowDraft)) throw notFound("Game not found");
  const engine = getEngine(game.gameSlug);
  if (!engine) throw notFound("This game's module is not installed");
  return { game, engine };
}

export async function listLevels(gameSlug: string, publishedOnly = true) {
  await connectDB();
  const filter: Record<string, unknown> = { gameSlug: String(gameSlug) };
  if (publishedOnly) filter.isPublished = true;
  return Level.find(filter).sort({ levelNumber: 1 }).lean<LevelDoc[]>();
}

export async function getLevel(gameSlug: string, levelNumber: number, publishedOnly = true) {
  await connectDB();
  const filter: Record<string, unknown> = { gameSlug: String(gameSlug), levelNumber: Number(levelNumber) };
  if (publishedOnly) filter.isPublished = true;
  const level = await Level.findOne(filter).lean<LevelDoc>();
  if (!level) throw notFound("Level not found");
  return level;
}

/** Validates a level configuration with the module's Zod schema (used by admin + seed). */
export function validateLevelConfig(engine: GameEngine, config: unknown) {
  const parsed = engine.configSchema.safeParse(config);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join(".") || "config"}: ${i.message}`).join("; ");
    throw badRequest(`Invalid level configuration — ${msg}`);
  }
  return parsed.data;
}

/** Keep `games.totalLevels` in sync with published levels. */
export async function refreshLevelCount(gameSlug: string) {
  const count = await Level.countDocuments({ gameSlug, isPublished: true });
  await Game.updateOne({ gameSlug }, { $set: { totalLevels: count } });
  return count;
}

/**
 * Installs (or updates) a registered module into MongoDB: metadata + initial levels.
 * Existing admin edits are preserved unless `overwrite` is true.
 */
export async function installModule(engine: GameEngine, opts: { overwrite?: boolean; publish?: boolean; order?: number } = {}) {
  await connectDB();
  const m = engine.meta;
  const base = {
    name: m.name,
    tagline: m.tagline,
    description: m.description,
    thumbnail: m.thumbnail,
    category: m.categories,
    difficulty: m.difficulty,
    enabledModes: m.supportedModes,
    accent: m.accent,
    howToPlay: m.howToPlay,
    seo: m.seo,
  };
  const existing = await Game.findOne({ gameSlug: m.slug });
  let game;
  if (!existing) {
    game = await Game.create({
      gameSlug: m.slug,
      ...base,
      supportedModes: m.supportedModes,
      minPlayers: m.minPlayers,
      previewable: m.previewable,
      status: opts.publish ? "published" : "draft",
      order: opts.order ?? 100,
    });
  } else {
    const set: Record<string, unknown> = { supportedModes: m.supportedModes, minPlayers: m.minPlayers, previewable: m.previewable };
    if (opts.overwrite) Object.assign(set, base);
    if (opts.publish) set.status = "published";
    if (opts.order !== undefined && opts.overwrite) set.order = opts.order;
    await Game.updateOne({ _id: existing._id }, { $set: set });
    game = existing;
  }
  for (const lvl of engine.levels) {
    const configuration = validateLevelConfig(engine, lvl.config);
    const doc = {
      gameSlug: m.slug,
      title: lvl.title,
      difficulty: lvl.difficulty,
      configuration,
      rewards: lvl.rewards,
    };
    if (opts.overwrite) {
      await Level.updateOne(
        { gameId: game._id, levelNumber: lvl.levelNumber },
        { $set: doc, $setOnInsert: { isPublished: true } },
        { upsert: true },
      );
    } else {
      await Level.updateOne(
        { gameId: game._id, levelNumber: lvl.levelNumber },
        { $setOnInsert: { ...doc, isPublished: true } },
        { upsert: true },
      );
    }
  }
  await refreshLevelCount(m.slug);
  return game;
}
