import { Couple, GameSession, User } from "@/models";
import { startOfWeek, weekKey } from "@/lib/dates";
import { grantXp } from "./xp";
import { notify } from "./notifications";

export const WEEKLY_GOAL = { levels: 10, rewardXP: 150, title: "Complete 10 levels together this week" };

/** Levels completed this ISO week by either partner (solo, co-op, duels — everything counts). */
export async function weeklyProgress(coupleId: string) {
  const couple = await Couple.findById(coupleId).select("partnerOne partnerTwo weeklyClaims").lean();
  if (!couple) return { count: 0, goal: WEEKLY_GOAL.levels, claimed: false, week: weekKey() };
  const players = [couple.partnerOne, couple.partnerTwo].filter(Boolean);
  const count = await GameSession.countDocuments({
    players: { $in: players },
    sessionStatus: "completed",
    completedAt: { $gte: startOfWeek() },
  });
  return { count, goal: WEEKLY_GOAL.levels, claimed: (couple.weeklyClaims ?? []).includes(weekKey()), week: weekKey() };
}

export async function checkWeeklyGoal(coupleId: string) {
  const p = await weeklyProgress(coupleId);
  if (p.claimed || p.count < p.goal) return;
  // atomic claim: only the first request this week wins
  const claimed = await Couple.findOneAndUpdate(
    { _id: coupleId, weeklyClaims: { $ne: p.week } },
    { $addToSet: { weeklyClaims: p.week } },
    { new: true },
  ).lean();
  if (!claimed || claimed.status !== "active") return;
  for (const pid of [claimed.partnerOne, claimed.partnerTwo]) {
    if (!pid) continue;
    const u = await User.findById(pid).select("coupleId").lean();
    if (!u) continue;
    await grantXp({ userId: pid, coupleId: u.coupleId ?? null, amount: WEEKLY_GOAL.rewardXP, reason: "weekly:goal", refKey: `weekly:${coupleId}:${p.week}:${pid}` });
    await notify(pid, { type: "weekly", title: `Weekly goal reached! +${WEEKLY_GOAL.rewardXP} XP each 🎉`, body: WEEKLY_GOAL.title, link: "/dashboard" });
  }
}
