import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { startOfWeek } from "@/lib/dates";
import { Activity, Couple, Game, GameSession, PlayerProgress, User, UserAchievement, Achievement, XpLedger, levelFromXp } from "@/models";
import { getEngine } from "@/games/registry";
import { oid, sameId } from "./errors";
import { getCoupleForUser, partnerIdOf } from "./couples";
import { liveStreak } from "./xp";
import { listActiveSessions } from "./sessions";
import { getOrCreateDaily, serializeChallenge } from "./challenges";
import { weeklyProgress, WEEKLY_GOAL } from "./weekly";
import { listPublishedGames } from "./catalog";
import { bus } from "../realtime/bus";

export async function publicUser(id: Types.ObjectId | string) {
  const u = await User.findById(id).select("username avatar xp levelsCompleted gamesPlayed streak").lean();
  if (!u) return null;
  return {
    id: String(u._id),
    name: u.username,
    avatar: u.avatar ?? null,
    xp: u.xp ?? 0,
    level: levelFromXp(u.xp ?? 0).level,
    levelsCompleted: u.levelsCompleted ?? 0,
    gamesPlayed: u.gamesPlayed ?? 0,
    streak: liveStreak(u.streak?.current ?? 0, u.streak?.lastDay),
    online: bus.isOnline(String(u._id)),
  };
}

export async function getProgressMap(userId: string) {
  await connectDB();
  const docs = await PlayerProgress.find({ userId: oid(userId) }).lean();
  return Object.fromEntries(
    docs.map((d) => [
      d.gameSlug,
      {
        completedLevels: d.completedLevels ?? [],
        unlockedLevels: d.unlockedLevels ?? [1],
        currentLevel: d.currentLevel ?? 1,
        bestScores: (d.bestScores ?? {}) as Record<string, { score: number; stars: number; timeMs?: number; perfect?: boolean }>,
        totalXP: d.totalXP ?? 0,
      },
    ]),
  );
}

export type ProgressMap = Awaited<ReturnType<typeof getProgressMap>>;

export async function getDashboard(userId: string) {
  await connectDB();
  const me = await publicUser(userId);
  const couple = await getCoupleForUser(userId);
  const partnerId = couple ? partnerIdOf(couple, userId) : null;
  const partner = partnerId ? await publicUser(partnerId) : null;
  const [inProgress, progress, games, dailyDoc] = await Promise.all([
    listActiveSessions(userId, 8),
    getProgressMap(userId),
    listPublishedGames(),
    getOrCreateDaily(userId),
  ]);
  const activityFilter = couple?.status === "active" ? { coupleId: couple._id } : { actorId: oid(userId) };
  const activity = await Activity.find(activityFilter).sort({ createdAt: -1 }).limit(12).lean();
  const recentAchievements = await UserAchievement.find({ userId: { $in: [oid(userId), ...(partnerId ? [oid(partnerId)] : [])] } })
    .sort({ unlockedAt: -1 })
    .limit(6)
    .lean();
  const achDocs = await Achievement.find({ _id: { $in: recentAchievements.map((a) => a.achievementId) } }).lean();

  const gameProgress = games.map((g) => {
    const p = progress[g.slug];
    const done = p?.completedLevels.length ?? 0;
    return { ...g, completed: done, percent: g.totalLevels ? Math.round((done / g.totalLevels) * 100) : 0, nextLevel: Math.min(g.totalLevels, (p?.currentLevel ?? 1)) };
  });
  // recommendations: games not finished, least-played first, partner-friendly when paired
  const recommended = [...gameProgress]
    .filter((g) => g.percent < 100 && (partner || g.minPlayers === 1))
    .sort((a, b) => a.percent - b.percent)
    .slice(0, 3);

  const dailyGame = dailyDoc ? games.find((g) => g.slug === dailyDoc.gameSlug) : null;
  const sharedXP = couple?.status === "active" ? couple.sharedXP : me?.xp ?? 0;
  return {
    me,
    partner,
    couple: couple
      ? {
          id: String(couple._id),
          name: couple.coupleName,
          status: couple.status,
          inviteCode: couple.status === "pending" ? couple.inviteCode : null,
          streak: liveStreak(couple.currentStreak, couple.lastStreakDay),
          longestStreak: couple.longestStreak,
          gamesTogether: couple.gamesTogether,
          sharedXP,
          pairedAt: couple.pairedAt,
        }
      : null,
    totals: {
      gamesPlayed: (me?.gamesPlayed ?? 0) + (partner?.gamesPlayed ?? 0),
      levelsCompleted: (me?.levelsCompleted ?? 0) + (partner?.levelsCompleted ?? 0),
      combinedXP: (me?.xp ?? 0) + (partner?.xp ?? 0),
    },
    inProgress,
    gameProgress,
    recommended,
    daily: dailyDoc ? { ...serializeChallenge(dailyDoc, userId, dailyGame?.name), thumbnail: dailyGame?.thumbnail ?? "" } : null,
    weekly: couple?.status === "active" ? { ...(await weeklyProgress(String(couple._id))), title: WEEKLY_GOAL.title, rewardXP: WEEKLY_GOAL.rewardXP } : null,
    activity: activity.map((a) => ({ id: String(a._id), actorId: String(a.actorId), type: a.type, message: a.message, createdAt: a.createdAt })),
    achievements: recentAchievements.map((ua) => {
      const a = achDocs.find((x) => sameId(x._id, ua.achievementId));
      return { id: String(ua._id), userId: String(ua.userId), name: a?.name ?? "", icon: a?.icon ?? "🏆", unlockedAt: ua.unlockedAt };
    }),
  };
}

export async function getCoupleStats(userId: string) {
  await connectDB();
  const couple = await getCoupleForUser(userId);
  const partnerId = couple ? partnerIdOf(couple, userId) : null;
  const ids = [oid(userId), ...(partnerId ? [oid(partnerId)] : [])];
  const perGame = await GameSession.aggregate<{ _id: { slug: string; player: Types.ObjectId }; played: number; completed: number; bestScore: number; avgStars: number; totalMs: number }>([
    { $match: { players: { $in: ids }, sessionStatus: { $in: ["completed", "failed"] } } },
    { $unwind: "$players" },
    { $match: { players: { $in: ids } } },
    {
      $group: {
        _id: { slug: "$gameSlug", player: "$players" },
        played: { $sum: 1 },
        completed: { $sum: { $cond: [{ $eq: ["$sessionStatus", "completed"] }, 1, 0] } },
        bestScore: { $max: "$result.score" },
        avgStars: { $avg: "$result.stars" },
        totalMs: { $sum: { $ifNull: ["$result.stats.timeMs", 0] } },
      },
    },
  ]);
  const together = await GameSession.countDocuments({ coupleId: couple?._id ?? null, "players.1": { $exists: true }, sessionStatus: "completed" });
  const games = await Game.find({ gameSlug: { $in: [...new Set(perGame.map((p) => p._id.slug))] } }).select("gameSlug name").lean();
  return {
    together,
    players: await Promise.all(ids.map((id) => publicUser(id))),
    perGame: perGame.map((p) => ({
      gameSlug: p._id.slug,
      gameName: games.find((g) => g.gameSlug === p._id.slug)?.name ?? getEngine(p._id.slug)?.meta.name ?? p._id.slug,
      playerId: String(p._id.player),
      played: p.played,
      completed: p.completed,
      bestScore: p.bestScore ?? 0,
      avgStars: Math.round((p.avgStars ?? 0) * 10) / 10,
      minutes: Math.round(p.totalMs / 60000),
    })),
  };
}

export async function getLeaderboards(userId: string, gameSlug?: string) {
  await connectDB();
  const couples = await Couple.find({ status: "active", sharedXP: { $gt: 0 } }).sort({ sharedXP: -1 }).limit(20).lean();
  const memberIds = couples.flatMap((c) => [c.partnerOne, c.partnerTwo]).filter(Boolean);
  const members = await User.find({ _id: { $in: memberIds } }).select("username preferences avatar").lean();
  const nameOf = (id: unknown) => members.find((m) => sameId(m._id, id));
  const visible = (id: unknown) => nameOf(id)?.preferences?.showOnLeaderboard !== false;
  const mine = await User.findById(userId).select("coupleId").lean();

  const allTime = couples
    .filter((c) => visible(c.partnerOne) && visible(c.partnerTwo))
    .map((c, i) => ({
      rank: i + 1,
      coupleId: String(c._id),
      name: c.coupleName || `${nameOf(c.partnerOne)?.username ?? "?"} & ${nameOf(c.partnerTwo)?.username ?? "?"}`,
      xp: c.sharedXP,
      streak: liveStreak(c.currentStreak, c.lastStreakDay),
      isMe: sameId(c._id, mine?.coupleId),
    }));

  const weeklyAgg = await XpLedger.aggregate<{ _id: Types.ObjectId; xp: number }>([
    { $match: { createdAt: { $gte: startOfWeek() }, coupleId: { $ne: null } } },
    { $group: { _id: "$coupleId", xp: { $sum: "$amount" } } },
    { $sort: { xp: -1 } },
    { $limit: 20 },
  ]);
  const weeklyCouples = await Couple.find({ _id: { $in: weeklyAgg.map((w) => w._id) }, status: "active" }).lean();
  const weeklyMembers = await User.find({ _id: { $in: weeklyCouples.flatMap((c) => [c.partnerOne, c.partnerTwo]) } }).select("username preferences").lean();
  const weekly = weeklyAgg
    .map((w) => {
      const c = weeklyCouples.find((x) => sameId(x._id, w._id));
      if (!c) return null;
      const a = weeklyMembers.find((m) => sameId(m._id, c.partnerOne));
      const b = weeklyMembers.find((m) => sameId(m._id, c.partnerTwo));
      if (a?.preferences?.showOnLeaderboard === false || b?.preferences?.showOnLeaderboard === false) return null;
      return { coupleId: String(c._id), name: c.coupleName || `${a?.username ?? "?"} & ${b?.username ?? "?"}`, xp: w.xp, isMe: sameId(c._id, mine?.coupleId) };
    })
    .filter(Boolean)
    .map((x, i) => ({ rank: i + 1, ...x! }));

  let perGame: Array<{ rank: number; userId: string; name: string; xp: number; levels: number; isMe: boolean }> = [];
  if (gameSlug) {
    const top = await PlayerProgress.find({ gameSlug: String(gameSlug), totalXP: { $gt: 0 } }).sort({ totalXP: -1 }).limit(30).lean();
    const users = await User.find({ _id: { $in: top.map((t) => t.userId) } }).select("username preferences").lean();
    perGame = top
      .filter((t) => users.find((u) => sameId(u._id, t.userId))?.preferences?.showOnLeaderboard !== false)
      .slice(0, 20)
      .map((t, i) => ({
        rank: i + 1,
        userId: String(t.userId),
        name: users.find((u) => sameId(u._id, t.userId))?.username ?? "Player",
        xp: t.totalXP,
        levels: t.completedLevels?.length ?? 0,
        isMe: sameId(t.userId, userId),
      }));
  }
  return { allTime, weekly, perGame };
}

export async function listAchievementsFor(userId: string) {
  await connectDB();
  const couple = await getCoupleForUser(userId);
  const partnerId = couple ? partnerIdOf(couple, userId) : null;
  const [all, mine, theirs] = await Promise.all([
    Achievement.find().sort({ order: 1 }).lean(),
    UserAchievement.find({ userId: oid(userId) }).lean(),
    partnerId ? UserAchievement.find({ userId: oid(partnerId) }).lean() : Promise.resolve([]),
  ]);
  return all.map((a) => ({
    id: String(a._id),
    key: a.key,
    name: a.name,
    description: a.description,
    icon: a.icon,
    tier: a.tier,
    rewardXP: a.rewardXP,
    unlockedAt: mine.find((m) => sameId(m.achievementId, a._id))?.unlockedAt ?? null,
    partnerUnlockedAt: theirs.find((m) => sameId(m.achievementId, a._id))?.unlockedAt ?? null,
  }));
}
