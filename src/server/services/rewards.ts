/**
 * Turns a finished session into progress, XP, streaks, achievements, activity
 * and notifications — for every player in the session. Fully idempotent: XP is
 * keyed by `session:<id>:<user>` in the ledger, progress uses $addToSet/$max/$min.
 */
import { Types } from "mongoose";
import { Couple, Game, GameSession, Level, PlayerProgress, User, type GameSessionDoc } from "@/models";
import type { GameEngine, GameResult } from "@/games/core/types";
import { grantXp, touchStreaks } from "./xp";
import { evaluateAchievements } from "./achievements";
import { logActivity, notify } from "./notifications";
import { recordChallengeResult } from "./challenges";
import { checkWeeklyGoal } from "./weekly";
import { sameId } from "./errors";

export interface RewardSummary {
  xp: number;
  firstCompletion: boolean;
  newBest: boolean;
  unlockedLevel: number | null;
  achievements: Array<{ key: string; name: string; icon: string; rewardXP: number }>;
}

/** Replays earn a fraction; playing together earns a bonus. */
export function computeXp(opts: {
  baseXp: number;
  perfectBonus: number;
  result: Pick<GameResult, "perfect" | "stars">;
  firstCompletion: boolean;
  firstPerfect: boolean;
  together: boolean;
}) {
  let xp = opts.firstCompletion ? opts.baseXp : Math.round(opts.baseXp * 0.2);
  xp = Math.round(xp * (0.6 + 0.4 * (opts.result.stars / 3)));
  if (opts.result.perfect && opts.firstPerfect) xp += opts.perfectBonus;
  if (opts.together) xp = Math.round(xp * 1.2);
  return Math.max(opts.firstCompletion ? 10 : 2, xp);
}

const stars = (n: number) => "★".repeat(n) + "☆".repeat(Math.max(0, 3 - n));

export async function finalizeSession(session: GameSessionDoc, engine: GameEngine): Promise<GameSessionDoc> {
  const result = session.result as GameResult & { xpAwarded?: number };
  const completed = session.sessionStatus === "completed";
  const [game, level] = await Promise.all([
    Game.findById(session.gameId).select("name totalLevels").lean(),
    Level.findById(session.levelId).select("rewards levelNumber").lean(),
  ]);
  const together = session.players.length > 1;
  const rewards: Record<string, RewardSummary> = {};
  const parTimeMs = (session.currentGameState as { parTimeMs?: number })?.parTimeMs;
  const speedRun = completed && typeof parTimeMs === "number" && (result.stats?.timeMs ?? Infinity) < parTimeMs * 0.5;
  const quizPerfect = completed && engine.slug === "know-me-quiz" && result.perfect;

  for (const pid of session.players as Types.ObjectId[]) {
    const userId = String(pid);
    const summary: RewardSummary = { xp: 0, firstCompletion: false, newBest: false, unlockedLevel: null, achievements: [] };
    const user = await User.findById(pid).select("username coupleId").lean();
    if (!user) continue;

    if (completed) {
      const progress = await PlayerProgress.findOneAndUpdate(
        { userId: pid, gameId: session.gameId },
        {
          $setOnInsert: { gameSlug: session.gameSlug, unlockedLevels: [1], completedLevels: [], bestScores: {}, currentLevel: 1 },
          $set: { coupleId: user.coupleId ?? null },
        },
        { upsert: true, new: true },
      ).lean();
      const n = session.levelNumber;
      const prevBest = (progress?.bestScores as Record<string, { score?: number; perfect?: boolean }> | undefined)?.[String(n)];
      summary.firstCompletion = !(progress?.completedLevels ?? []).includes(n);
      summary.newBest = !prevBest || (prevBest.score ?? 0) < result.score;
      const totalLevels = game?.totalLevels ?? engine.levels.length;
      const next = n + 1 <= totalLevels ? n + 1 : null;
      summary.unlockedLevel = next && !(progress?.unlockedLevels ?? []).includes(next) ? next : null;

      summary.xp = computeXp({
        baseXp: level?.rewards?.xp ?? 50,
        perfectBonus: level?.rewards?.perfectBonus ?? 20,
        result,
        firstCompletion: summary.firstCompletion,
        firstPerfect: !prevBest?.perfect,
        together,
      });

      const best = `bestScores.${n}`;
      await PlayerProgress.updateOne(
        { userId: pid, gameId: session.gameId },
        {
          $addToSet: { completedLevels: n, unlockedLevels: { $each: next ? [n, next] : [n] } },
          $max: {
            [`${best}.score`]: result.score,
            [`${best}.stars`]: result.stars,
            currentLevel: next ?? n,
          },
          $min: { [`${best}.timeMs`]: result.stats?.timeMs ?? 0 },
          $set: { lastPlayedAt: new Date(), ...(result.perfect ? { [`${best}.perfect`]: true } : {}), [`${best}.achievedAt`]: new Date() },
          $inc: { totalXP: summary.xp },
        },
      );
      if (summary.firstCompletion) await User.updateOne({ _id: pid }, { $inc: { levelsCompleted: 1 } });
      summary.xp = await grantXp({
        userId: pid,
        coupleId: user.coupleId ?? null,
        amount: summary.xp,
        reason: `level:${session.gameSlug}:${n}`,
        refKey: `session:${session._id}:${userId}`,
        gameSlug: session.gameSlug,
      });
    }

    await touchStreaks(pid, user.coupleId ?? null);
    if (completed) {
      summary.achievements = await evaluateAchievements(pid, { speedRun, quizPerfect });
      await maybeNotifyBeatScore(session, userId, user.username, result.score, game?.name ?? engine.meta.name);
    }
    rewards[userId] = summary;
  }

  if (completed && together && session.coupleId) {
    await Couple.updateOne({ _id: session.coupleId }, { $inc: { gamesTogether: 1 } });
    // gamesTogether-based achievements need a second pass now the counter moved
    for (const pid of session.players) {
      const extra = await evaluateAchievements(pid, {});
      rewards[String(pid)]?.achievements.push(...extra);
    }
  }

  // activity + partner notifications
  const actor = session.players.length === 1 ? session.players[0] : session.createdBy;
  const names = await User.find({ _id: { $in: session.players } }).select("username").lean();
  const who = names.map((u) => u.username).join(" & ");
  const label = `${game?.name ?? engine.meta.name} level ${session.levelNumber}`;
  const coupleId = session.coupleId ?? (await User.findById(actor).select("coupleId").lean())?.coupleId ?? null;
  await logActivity({
    coupleId,
    actorId: actor,
    type: completed ? "level_completed" : "level_failed",
    message: completed ? `${who} completed ${label} ${stars(result.stars)}` : `${who} ran out of luck on ${label} — try again!`,
    data: { gameSlug: session.gameSlug, levelNumber: session.levelNumber, score: result.score, stars: result.stars, sessionId: String(session._id) },
  });

  if (completed && coupleId && session.players.length === 1 && !session.challengeId) {
    const couple = await Couple.findById(coupleId).select("partnerOne partnerTwo status").lean();
    const partner = couple && couple.status === "active" ? (sameId(couple.partnerOne, actor) ? couple.partnerTwo : couple.partnerOne) : null;
    if (partner) {
      await notify(partner, {
        type: "partner_completed",
        title: `${who} completed ${label} ${stars(result.stars)}`,
        body: `Score ${result.score}. Think you can beat it?`,
        link: `/games/${session.gameSlug}`,
      });
    }
  }

  if (session.challengeId) {
    for (const pid of session.players) await recordChallengeResult(String(session.challengeId), String(pid), session);
  }
  if (completed && coupleId) await checkWeeklyGoal(String(coupleId));

  const total = Object.values(rewards).reduce((s, r) => s + r.xp, 0);
  return (await GameSession.findByIdAndUpdate(
    session._id,
    { $set: { "result.rewards": rewards, "result.xpAwarded": total } },
    { new: true },
  ).lean<GameSessionDoc>())!;
}

async function maybeNotifyBeatScore(session: GameSessionDoc, userId: string, username: string, score: number, gameName: string) {
  if (session.players.length > 1) return;
  const me = await User.findById(userId).select("coupleId").lean();
  if (!me?.coupleId) return;
  const couple = await Couple.findById(me.coupleId).select("partnerOne partnerTwo status").lean();
  if (!couple || couple.status !== "active") return;
  const partnerId = sameId(couple.partnerOne, userId) ? couple.partnerTwo : couple.partnerOne;
  if (!partnerId) return;
  const p = await PlayerProgress.findOne({ userId: partnerId, gameId: session.gameId }).select("bestScores").lean();
  const theirs = (p?.bestScores as Record<string, { score?: number }> | undefined)?.[String(session.levelNumber)]?.score;
  if (theirs !== undefined && score > theirs) {
    await notify(partnerId, {
      type: "beat_score",
      title: `${username} beat your score on ${gameName} level ${session.levelNumber}! 😏`,
      body: `${score} vs your ${theirs}. Rematch?`,
      link: `/games/${session.gameSlug}`,
    });
  }
}
