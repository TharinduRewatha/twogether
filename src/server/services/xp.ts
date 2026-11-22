import { Types } from "mongoose";
import { Couple, User, XpLedger } from "@/models";
import { dayKey, previousDayKey } from "@/lib/dates";

/**
 * Grants XP exactly once per `refKey` (unique index on the ledger), then
 * atomically increments the user's XP and the couple's shared XP.
 * Returns the amount granted (0 if it had already been granted).
 */
export async function grantXp(opts: {
  userId: Types.ObjectId | string;
  coupleId?: Types.ObjectId | string | null;
  amount: number;
  reason: string;
  refKey: string;
  gameSlug?: string | null;
}): Promise<number> {
  const amount = Math.max(0, Math.round(opts.amount));
  if (!amount) return 0;
  try {
    await XpLedger.create({
      userId: opts.userId,
      coupleId: opts.coupleId ?? null,
      amount,
      reason: opts.reason,
      refKey: opts.refKey,
      gameSlug: opts.gameSlug ?? null,
    });
  } catch (err: unknown) {
    if ((err as { code?: number }).code === 11000) return 0; // already granted
    throw err;
  }
  await User.updateOne({ _id: opts.userId }, { $inc: { xp: amount } });
  if (opts.coupleId) await Couple.updateOne({ _id: opts.coupleId }, { $inc: { sharedXP: amount } });
  return amount;
}

/**
 * Personal streak + couple streak. A couple streak day counts when BOTH
 * partners played that (UTC) day; it continues if the previous streak day was yesterday.
 */
export async function touchStreaks(userId: Types.ObjectId | string, coupleId?: Types.ObjectId | string | null) {
  const today = dayKey();
  const yesterday = previousDayKey(today);
  const user = await User.findById(userId).select("streak");
  if (user && user.streak?.lastDay !== today) {
    const current = user.streak?.lastDay === yesterday ? (user.streak.current ?? 0) + 1 : 1;
    await User.updateOne(
      { _id: userId, "streak.lastDay": { $ne: today } },
      { $set: { "streak.current": current, "streak.lastDay": today }, $max: { "streak.longest": current } },
    );
  }
  if (!coupleId) return;
  const couple = await Couple.findById(coupleId);
  if (!couple || couple.status !== "active") return;
  const field = String(couple.partnerOne) === String(userId) ? "partnerOneLastDay" : "partnerTwoLastDay";
  await Couple.updateOne({ _id: coupleId }, { $set: { [field]: today } });
  const fresh = await Couple.findById(coupleId);
  if (!fresh) return;
  if (fresh.partnerOneLastDay === today && fresh.partnerTwoLastDay === today && fresh.lastStreakDay !== today) {
    const next = fresh.lastStreakDay === yesterday ? fresh.currentStreak + 1 : 1;
    // conditional update: only one concurrent request can advance the streak for today
    await Couple.updateOne(
      { _id: coupleId, lastStreakDay: { $ne: today } },
      { $set: { currentStreak: next, lastStreakDay: today }, $max: { longestStreak: next } },
    );
  }
}

/** A streak is only "current" if it was extended today or yesterday. */
export function liveStreak(current: number, lastDay: string | null | undefined): number {
  if (!lastDay) return 0;
  const today = dayKey();
  return lastDay === today || lastDay === previousDayKey(today) ? current : 0;
}
