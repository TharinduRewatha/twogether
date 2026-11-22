import { Types } from "mongoose";
import { Achievement, Challenge, Couple, Media, PlayerProgress, User, UserAchievement } from "@/models";
import { grantXp } from "./xp";
import { logActivity, notify } from "./notifications";

/** Seed definitions — criteria types are evaluated in `metricFor` below. */
export const ACHIEVEMENT_DEFINITIONS = [
  { key: "first-steps", name: "First Steps", description: "Complete your first level.", icon: "👣", criteria: { type: "levelsCompleted", value: 1 }, rewardXP: 25, tier: "bronze" },
  { key: "first-game-together", name: "First Game Together", description: "Finish a co-op or two-player game with your partner.", icon: "💞", criteria: { type: "gamesTogether", value: 1 }, rewardXP: 75, tier: "heart" },
  { key: "ten-levels", name: "10 Levels Completed", description: "Complete 10 different levels.", icon: "🔟", criteria: { type: "levelsCompleted", value: 10 }, rewardXP: 100, tier: "silver" },
  { key: "twenty-five-levels", name: "Quarter Century", description: "Complete 25 different levels.", icon: "🌟", criteria: { type: "levelsCompleted", value: 25 }, rewardXP: 200, tier: "gold" },
  { key: "all-levels", name: "Completionists", description: "Complete all 50 launch levels.", icon: "👑", criteria: { type: "levelsCompleted", value: 50 }, rewardXP: 500, tier: "gold" },
  { key: "puzzle-masters", name: "Puzzle Masters", description: "Complete all 10 Love Puzzle levels.", icon: "🧩", criteria: { type: "gameLevels", value: 10, game: "love-puzzle" }, rewardXP: 250, tier: "gold" },
  { key: "word-wizards", name: "Word Wizards", description: "Complete all 10 Love Hangman levels.", icon: "🔤", criteria: { type: "gameLevels", value: 10, game: "love-hangman" }, rewardXP: 250, tier: "gold" },
  { key: "quiz-champions", name: "Quiz Champions", description: "Complete 5 How Well Do You Know Me? levels.", icon: "🏆", criteria: { type: "gameLevels", value: 5, game: "know-me-quiz" }, rewardXP: 200, tier: "silver" },
  { key: "memory-experts", name: "Memory Experts", description: "Complete all 10 Match My Heart levels.", icon: "🧠", criteria: { type: "gameLevels", value: 10, game: "match-my-heart" }, rewardXP: 250, tier: "gold" },
  { key: "maze-runners", name: "Maze Runners", description: "Complete all 10 Find My Heart mazes.", icon: "🗺️", criteria: { type: "gameLevels", value: 10, game: "find-my-heart" }, rewardXP: 250, tier: "gold" },
  { key: "perfect-match", name: "Perfect Match", description: "Score 100% compatibility in a quiz.", icon: "💯", criteria: { type: "quizPerfect", value: 1 }, rewardXP: 150, tier: "heart" },
  { key: "flawless", name: "Flawless", description: "Earn 5 perfect (3-star, no-hint) levels.", icon: "💎", criteria: { type: "perfectLevels", value: 5 }, rewardXP: 150, tier: "silver" },
  { key: "speed-demons", name: "Speed Run", description: "Finish a level in under half its par time.", icon: "⚡", criteria: { type: "speedRun", value: 1 }, rewardXP: 100, tier: "silver" },
  { key: "streak-3", name: "Three in a Row", description: "Reach a 3-day couple streak.", icon: "🔥", criteria: { type: "coupleStreak", value: 3 }, rewardXP: 75, tier: "bronze" },
  { key: "streak-7", name: "7-Day Couple Streak", description: "Both of you play 7 days in a row.", icon: "📅", criteria: { type: "coupleStreak", value: 7 }, rewardXP: 200, tier: "heart" },
  { key: "streak-30", name: "Unbreakable", description: "Reach a 30-day couple streak.", icon: "♾️", criteria: { type: "coupleStreak", value: 30 }, rewardXP: 750, tier: "gold" },
  { key: "rising-stars", name: "Rising Stars", description: "Earn 1,000 XP.", icon: "✨", criteria: { type: "totalXP", value: 1000 }, rewardXP: 50, tier: "bronze" },
  { key: "love-legends", name: "Love Legends", description: "Earn 10,000 XP.", icon: "🏅", criteria: { type: "totalXP", value: 10000 }, rewardXP: 300, tier: "gold" },
  { key: "duelists", name: "Friendly Rivals", description: "Win 3 challenges against your partner.", icon: "⚔️", criteria: { type: "challengesWon", value: 3 }, rewardXP: 150, tier: "silver" },
  { key: "memory-keepers", name: "Memory Keepers", description: "Upload 5 photos to Our Memories.", icon: "📸", criteria: { type: "photosUploaded", value: 5 }, rewardXP: 75, tier: "bronze" },
] as const;

export interface AchievementContext {
  /** facts about the event that just happened (not stored anywhere else) */
  quizPerfect?: boolean;
  speedRun?: boolean;
}

type Metric = (userId: Types.ObjectId, game?: string | null) => Promise<number>;

function metricLoaders(ctx: AchievementContext): Record<string, Metric> {
  const user = async (id: Types.ObjectId) => User.findById(id).select("xp levelsCompleted coupleId streak").lean();
  return {
    levelsCompleted: async (id) => (await user(id))?.levelsCompleted ?? 0,
    totalXP: async (id) => (await user(id))?.xp ?? 0,
    gamesTogether: async (id) => {
      const u = await user(id);
      if (!u?.coupleId) return 0;
      return (await Couple.findById(u.coupleId).select("gamesTogether").lean())?.gamesTogether ?? 0;
    },
    coupleStreak: async (id) => {
      const u = await user(id);
      if (!u?.coupleId) return 0;
      return (await Couple.findById(u.coupleId).select("longestStreak").lean())?.longestStreak ?? 0;
    },
    gameLevels: async (id, game) => {
      const p = await PlayerProgress.findOne({ userId: id, gameSlug: game }).select("completedLevels").lean();
      return p?.completedLevels?.length ?? 0;
    },
    perfectLevels: async (id) => {
      const docs = await PlayerProgress.find({ userId: id }).select("bestScores").lean();
      return docs.reduce(
        (sum, d) => sum + Object.values((d.bestScores ?? {}) as Record<string, { perfect?: boolean }>).filter((b) => b?.perfect).length,
        0,
      );
    },
    challengesWon: async (id) => Challenge.countDocuments({ winnerId: id }),
    photosUploaded: async (id) => Media.countDocuments({ ownerId: id, kind: "photo" }),
    quizPerfect: async () => (ctx.quizPerfect ? 1 : 0),
    speedRun: async () => (ctx.speedRun ? 1 : 0),
  };
}

/**
 * Checks every achievement the user hasn't unlocked yet. Unique index on
 * (userId, achievementId) makes concurrent evaluation safe.
 */
export async function evaluateAchievements(userIdRaw: string | Types.ObjectId, ctx: AchievementContext = {}) {
  const userId = new Types.ObjectId(String(userIdRaw));
  const [all, owned] = await Promise.all([
    Achievement.find().lean(),
    UserAchievement.find({ userId }).select("achievementId").lean(),
  ]);
  const ownedSet = new Set(owned.map((o) => String(o.achievementId)));
  const loaders = metricLoaders(ctx);
  const cache = new Map<string, number>();
  const unlocked: Array<{ key: string; name: string; icon: string; rewardXP: number }> = [];

  for (const a of all) {
    if (ownedSet.has(String(a._id))) continue;
    const crit = a.criteria;
    if (!crit) continue;
    const load = loaders[crit.type];
    if (!load) continue;
    const cacheKey = `${crit.type}:${crit.game ?? ""}`;
    if (!cache.has(cacheKey)) cache.set(cacheKey, await load(userId, crit.game));
    if ((cache.get(cacheKey) ?? 0) < (crit.value ?? 1)) continue;
    try {
      await UserAchievement.create({ userId, achievementId: a._id });
    } catch (err) {
      if ((err as { code?: number }).code === 11000) continue;
      throw err;
    }
    unlocked.push({ key: a.key, name: a.name, icon: a.icon, rewardXP: a.rewardXP });
  }

  if (unlocked.length) {
    const u = await User.findById(userId).select("username coupleId").lean();
    for (const a of unlocked) {
      await grantXp({ userId, coupleId: u?.coupleId ?? null, amount: a.rewardXP, reason: `achievement:${a.key}`, refKey: `ach:${a.key}:${userId}` });
      await notify(userId, { type: "achievement", title: `${a.icon} Achievement unlocked: ${a.name}`, body: `+${a.rewardXP} XP`, link: "/achievements" });
      await logActivity({ coupleId: u?.coupleId ?? null, actorId: userId, type: "achievement", message: `${u?.username ?? "Someone"} unlocked ${a.icon} ${a.name}`, data: { key: a.key } });
    }
  }
  return unlocked;
}
