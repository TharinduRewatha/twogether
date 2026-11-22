import { Types } from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { dayKey, endOfDay } from "@/lib/dates";
import { Challenge, Game, Level, User, type ChallengeDoc, type GameSessionDoc } from "@/models";
import { hashSeed, randomSeed } from "@/games/core/rng";
import { getEngine } from "@/games/registry";
import { hangmanWordSchema } from "@/games/love-hangman/engine";
import { badRequest, conflict, forbidden, notFound, oid, sameId } from "./errors";
import { getActivePair } from "./couples";
import { logActivity, notify } from "./notifications";
import { grantXp } from "./xp";
import { evaluateAchievements } from "./achievements";
import { bus } from "../realtime/bus";

const WEEK = 7 * 24 * 3600 * 1000;
export const DAILY_BONUS_XP = 50;
export const DUEL_WIN_XP = 30;

export const duelInput = z.object({
  gameSlug: z.string().regex(/^[a-z0-9-]{2,60}$/),
  levelNumber: z.coerce.number().int().min(1).max(999),
  message: z.string().trim().max(200).optional(),
});

export const customWordInput = z.object({
  answer: hangmanWordSchema.shape.answer,
  hint: z.string().trim().min(1).max(140),
  category: z.string().trim().min(1).max(40).default("Just for you"),
  message: z.string().trim().max(200).optional(),
});

export async function createDuel(userId: string, raw: z.infer<typeof duelInput>) {
  await connectDB();
  const input = duelInput.parse(raw);
  const pair = await getActivePair(userId);
  if (!pair) throw badRequest("Pair with your partner to send challenges");
  const game = await Game.findOne({ gameSlug: input.gameSlug, status: "published", isActive: true }).lean();
  const engine = getEngine(input.gameSlug);
  if (!game || !engine) throw notFound("Game not found");
  if (!engine.meta.supportedModes.includes("competitive") || !game.enabledModes.includes("competitive")) {
    throw badRequest(`${game.name} can't be played as a duel`);
  }
  if (!(await Level.exists({ gameId: game._id, levelNumber: input.levelNumber, isPublished: true }))) throw notFound("Level not found");
  const me = await User.findById(userId).select("username").lean();
  const challenge = await Challenge.create({
    coupleId: pair.couple._id,
    gameId: game._id,
    gameSlug: game.gameSlug,
    levelNumber: input.levelNumber,
    type: "duel",
    createdBy: userId,
    assignedTo: [pair.partnerId],
    challengeData: { seed: randomSeed(), message: input.message ?? "" },
    expiresAt: new Date(Date.now() + WEEK),
  });
  await notify(pair.partnerId, {
    type: "challenge",
    title: `⚔️ ${me?.username} challenged you to ${game.name} level ${input.levelNumber}`,
    body: input.message || "Same puzzle, same shuffle — who'll score higher?",
    link: "/challenges",
  });
  await logActivity({ coupleId: pair.couple._id, actorId: userId, type: "challenge_sent", message: `${me?.username} sent a ${game.name} challenge` });
  bus.toCouple(String(pair.couple._id), "challenge:updated", { challengeId: String(challenge._id) });
  return challenge.toObject();
}

export async function createCustomWord(userId: string, raw: z.infer<typeof customWordInput>) {
  await connectDB();
  const input = customWordInput.parse(raw);
  const pair = await getActivePair(userId);
  if (!pair) throw badRequest("Pair with your partner to send a secret word");
  const game = await Game.findOne({ gameSlug: "love-hangman", status: "published", isActive: true }).lean();
  if (!game) throw notFound("Love Hangman is not available");
  const me = await User.findById(userId).select("username").lean();
  const challenge = await Challenge.create({
    coupleId: pair.couple._id,
    gameId: game._id,
    gameSlug: "love-hangman",
    levelNumber: 1,
    type: "custom-word",
    createdBy: userId,
    assignedTo: [pair.partnerId],
    challengeData: { seed: randomSeed(), message: input.message ?? "", custom: { answer: input.answer, hint: input.hint, category: input.category } },
    expiresAt: new Date(Date.now() + 2 * WEEK),
  });
  await notify(pair.partnerId, {
    type: "challenge",
    title: `🔤 ${me?.username} wrote a secret word for you`,
    body: input.message || "Crack it before the hearts run out!",
    link: "/challenges",
  });
  bus.toCouple(String(pair.couple._id), "challenge:updated", { challengeId: String(challenge._id) });
  return challenge.toObject();
}

/** Today's daily challenge — one per couple (or per solo user), same game for everyone. */
export async function getOrCreateDaily(userId: string) {
  await connectDB();
  const today = dayKey();
  const pair = await getActivePair(userId);
  const ownerKey = pair ? `c:${pair.couple._id}` : `u:${userId}`;
  const existing = await Challenge.findOne({ ownerKey, dailyKey: today, type: "daily" }).lean<ChallengeDoc>();
  if (existing) return existing;

  const games = await Game.find({ status: "published", isActive: true, minPlayers: 1 }).sort({ gameSlug: 1 }).lean();
  const eligible = games.filter((g) => {
    const e = getEngine(g.gameSlug);
    return e && e.meta.minPlayers === 1 && g.enabledModes.some((m) => m === "solo" || m === "competitive") && g.totalLevels > 0;
  });
  if (!eligible.length) return null;
  const h = hashSeed(`daily:${today}`);
  const game = eligible[h % eligible.length];
  const levelNumber = 1 + (hashSeed(`daily-level:${today}`) % Math.min(6, game.totalLevels));
  try {
    const doc = await Challenge.create({
      coupleId: pair?.couple._id ?? null,
      ownerKey,
      gameId: game._id,
      gameSlug: game.gameSlug,
      levelNumber,
      type: "daily",
      assignedTo: pair ? [pair.couple.partnerOne, pair.couple.partnerTwo] : [userId],
      status: "active",
      dailyKey: today,
      challengeData: { seed: `daily:${today}`, message: "Today's couple challenge" },
      expiresAt: endOfDay(),
    });
    return doc.toObject() as ChallengeDoc;
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return Challenge.findOne({ ownerKey, dailyKey: today, type: "daily" }).lean<ChallengeDoc>();
    throw err;
  }
}

export async function declineChallenge(userId: string, challengeId: string) {
  await connectDB();
  const ch = await Challenge.findById(oid(challengeId));
  if (!ch) throw notFound("Challenge not found");
  if (!ch.assignedTo.some((a) => sameId(a, userId)) || ch.type === "daily") throw forbidden();
  if (ch.status === "completed") throw conflict("Already completed");
  ch.status = "declined";
  await ch.save();
  if (ch.createdBy) {
    const me = await User.findById(userId).select("username").lean();
    await notify(ch.createdBy, { type: "challenge", title: `${me?.username} passed on your challenge this time`, link: "/challenges" });
  }
}

/** Records a participant's finished session; settles the challenge when everyone is done. */
export async function recordChallengeResult(challengeId: string, userId: string, session: GameSessionDoc) {
  const result = (session.result ?? {}) as { score?: number; stars?: number; stats?: { timeMs?: number } };
  const score = session.sessionStatus === "completed" ? (result.score ?? 0) : 0;
  const entry = {
    userId: new Types.ObjectId(userId),
    sessionId: session._id,
    score,
    stars: session.sessionStatus === "completed" ? (result.stars ?? 0) : 0,
    timeMs: result.stats?.timeMs ?? 0,
    completedAt: new Date(),
  };
  // atomic "push if this user has no result yet"
  const ch = await Challenge.findOneAndUpdate(
    { _id: oid(challengeId), "results.userId": { $ne: entry.userId } },
    { $push: { results: entry } },
    { new: true },
  ).lean<ChallengeDoc>();
  if (!ch) return;

  const participants = ch.type === "duel" ? [ch.createdBy!, ...ch.assignedTo] : ch.assignedTo;
  const done = participants.every((p) => ch.results.some((r) => sameId(r.userId, p)));
  const users = await User.find({ _id: { $in: participants } }).select("username coupleId").lean();
  const name = (id: unknown) => users.find((u) => sameId(u._id, id))?.username ?? "Someone";
  const game = await Game.findById(ch.gameId).select("name").lean();

  if (ch.type === "custom-word") {
    await Challenge.updateOne({ _id: ch._id }, { $set: { status: "completed", winnerId: score > 0 ? entry.userId : null } });
    if (ch.createdBy) {
      await notify(ch.createdBy, {
        type: "challenge",
        title: score > 0 ? `${name(userId)} cracked your secret word! 🎉` : `${name(userId)} couldn't crack your secret word 😈`,
        body: score > 0 ? `Score ${score}` : "Your secret is safe… for now.",
        link: "/challenges",
      });
    }
  } else if (!done) {
    const others = participants.filter((p) => !sameId(p, userId));
    for (const o of others) {
      await notify(o, {
        type: "challenge",
        title: `${name(userId)} finished ${ch.type === "daily" ? "today's challenge" : "your duel"} — score ${score}`,
        body: "Your turn to beat it!",
        link: "/challenges",
      });
    }
  } else {
    const sorted = [...ch.results].sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || (a.timeMs ?? 0) - (b.timeMs ?? 0));
    const winner = sorted.length > 1 && sorted[0].score !== sorted[1].score ? sorted[0].userId : null;
    const settled = await Challenge.findOneAndUpdate(
      { _id: ch._id, status: { $ne: "completed" } },
      { $set: { status: "completed", winnerId: winner, bonusAwarded: true } },
      { new: true },
    ).lean();
    if (settled) {
      if (ch.type === "duel" && winner) {
        const w = users.find((u) => sameId(u._id, winner));
        await grantXp({ userId: winner, coupleId: w?.coupleId ?? null, amount: DUEL_WIN_XP, reason: "duel:win", refKey: `duel:${ch._id}` });
        await evaluateAchievements(winner);
      }
      if (ch.type === "daily") {
        for (const p of participants) {
          const u = users.find((x) => sameId(x._id, p));
          await grantXp({ userId: p, coupleId: u?.coupleId ?? null, amount: DAILY_BONUS_XP, reason: "daily:complete", refKey: `daily:${ch._id}:${p}` });
        }
      }
      for (const p of participants) {
        await notify(p, {
          type: ch.type === "daily" ? "daily" : "challenge",
          title:
            ch.type === "daily"
              ? `Daily challenge complete! +${DAILY_BONUS_XP} XP each 💝`
              : winner
                ? `${name(winner)} won the ${game?.name} duel!`
                : `The ${game?.name} duel ended in a tie!`,
          body: sorted.map((r) => `${name(r.userId)}: ${r.score}`).join(" · "),
          link: "/challenges",
        });
      }
      await logActivity({
        coupleId: ch.coupleId ?? null,
        actorId: userId,
        type: "challenge_completed",
        message: ch.type === "daily" ? "Daily challenge completed together 💝" : winner ? `${name(winner)} won a ${game?.name} duel ⚔️` : `${game?.name} duel ended in a tie`,
      });
    }
  }
  if (ch.coupleId) bus.toCouple(String(ch.coupleId), "challenge:updated", { challengeId: String(ch._id) });
}

export async function listChallenges(userId: string) {
  await connectDB();
  await Challenge.updateMany({ status: { $in: ["pending", "active"] }, expiresAt: { $lt: new Date() } }, { $set: { status: "expired" } });
  const pair = await getActivePair(userId);
  const filter = pair ? { coupleId: pair.couple._id, type: { $ne: "daily" } } : { createdBy: oid(userId), type: { $ne: "daily" } };
  const docs = await Challenge.find(filter).sort({ createdAt: -1 }).limit(30).lean<ChallengeDoc[]>();
  const games = await Game.find({ _id: { $in: docs.map((d) => d.gameId) } }).select("name thumbnail").lean();
  return docs.map((d) => serializeChallenge(d, userId, games.find((g) => sameId(g._id, d.gameId))?.name));
}

export function serializeChallenge(d: ChallengeDoc, userId: string, gameName?: string) {
  const mine = d.results.find((r) => sameId(r.userId, userId));
  const isCreator = sameId(d.createdBy, userId);
  const isAssignee = d.assignedTo.some((a) => sameId(a, userId));
  const custom = d.challengeData?.custom as { category?: string } | null;
  const canPlay =
    !mine &&
    ["pending", "active"].includes(d.status) &&
    new Date(d.expiresAt) > new Date() &&
    (isAssignee || (d.type === "duel" && isCreator));
  return {
    id: String(d._id),
    type: d.type,
    gameSlug: d.gameSlug,
    gameName: gameName ?? d.gameSlug,
    levelNumber: d.levelNumber,
    status: d.status,
    message: d.challengeData?.message ?? "",
    // the secret word itself is never sent to the browser
    customCategory: d.type === "custom-word" ? (custom?.category ?? null) : null,
    createdBy: d.createdBy ? String(d.createdBy) : null,
    isCreator,
    canPlay,
    results: d.results.map((r) => ({ userId: String(r.userId), score: r.score, stars: r.stars, timeMs: r.timeMs })),
    winnerId: d.winnerId ? String(d.winnerId) : null,
    expiresAt: d.expiresAt,
    createdAt: d.createdAt,
  };
}
