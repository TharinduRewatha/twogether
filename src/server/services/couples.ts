import { randomBytes } from "node:crypto";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Challenge, Couple, CustomQuestion, GameSession, Media, Message, User, type CoupleDoc } from "@/models";
import { badRequest, conflict, notFound, sameId } from "./errors";
import { logActivity, notify } from "./notifications";
import { bus } from "../realtime/bus";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I confusion

export function generateInviteCode(len = 8) {
  const bytes = randomBytes(len);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export async function getCoupleForUser(userId: string | Types.ObjectId) {
  await connectDB();
  const user = await User.findById(userId).select("coupleId").lean();
  if (!user?.coupleId) return null;
  return Couple.findById(user.coupleId).lean<CoupleDoc>();
}

export function partnerIdOf(couple: Pick<CoupleDoc, "partnerOne" | "partnerTwo">, userId: string | Types.ObjectId) {
  if (sameId(couple.partnerOne, userId)) return couple.partnerTwo ? String(couple.partnerTwo) : null;
  if (sameId(couple.partnerTwo, userId)) return String(couple.partnerOne);
  return null;
}

/** Returns the active couple + partner id, or null if the user is not paired yet. */
export async function getActivePair(userId: string) {
  const couple = await getCoupleForUser(userId);
  if (!couple || couple.status !== "active" || !couple.partnerTwo) return null;
  return { couple, partnerId: partnerIdOf(couple, userId)! };
}

/** Creates a pending couple (or returns the existing one) with a fresh invite code. */
export async function createInvite(userId: string, coupleName?: string) {
  await connectDB();
  const existing = await getCoupleForUser(userId);
  if (existing) {
    if (existing.status === "active") throw conflict("You're already paired with a partner");
    return existing;
  }
  for (let i = 0; i < 5; i++) {
    try {
      const couple = await Couple.create({ partnerOne: userId, inviteCode: generateInviteCode(), coupleName: coupleName?.trim() ?? "" });
      await User.updateOne({ _id: userId }, { $set: { coupleId: couple._id } });
      return couple.toObject();
    } catch (err) {
      if ((err as { code?: number }).code !== 11000) throw err;
    }
  }
  throw new Error("Could not generate a unique invite code");
}

export async function regenerateInvite(userId: string) {
  const couple = await getCoupleForUser(userId);
  if (!couple || couple.status !== "pending") throw badRequest("No pending invite to refresh");
  const code = generateInviteCode();
  await Couple.updateOne({ _id: couple._id }, { $set: { inviteCode: code } });
  return code;
}

/** Joins a partner's couple with an invite code. Atomic: only one person can claim a code. */
export async function joinWithCode(userId: string, rawCode: string) {
  await connectDB();
  const code = String(rawCode).trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length < 6) throw badRequest("That invite code doesn't look right");
  const me = await User.findById(userId).select("coupleId username").lean();
  if (!me) throw notFound("User not found");
  const target = await Couple.findOne({ inviteCode: code }).lean<CoupleDoc>();
  if (!target) throw notFound("No couple found for that code");
  if (sameId(target.partnerOne, userId)) throw badRequest("That's your own invite code — share it with your partner!");
  if (target.status === "active") throw conflict("This invite code has already been used");

  if (me.coupleId) {
    const mine = await Couple.findById(me.coupleId).lean<CoupleDoc>();
    if (mine?.status === "active") throw conflict("You're already paired. Leave your current couple first.");
    // discard my own pending invite
    if (mine) await Couple.deleteOne({ _id: mine._id, status: "pending" });
  }
  const updated = await Couple.findOneAndUpdate(
    { _id: target._id, status: "pending", partnerTwo: null },
    { $set: { partnerTwo: userId, status: "active", pairedAt: new Date() } },
    { new: true },
  ).lean<CoupleDoc>();
  if (!updated) throw conflict("This invite code has already been used");
  await User.updateOne({ _id: userId }, { $set: { coupleId: updated._id } });

  await notify(updated.partnerOne, {
    type: "pairing",
    title: `${me.username} accepted your invite 💞`,
    body: "You're now connected. Pick a game and play together!",
    link: "/dashboard",
  });
  await logActivity({ coupleId: updated._id, actorId: userId, type: "paired", message: `${me.username} joined — you're now a couple on Twogether!` });
  bus.toUser(String(updated.partnerOne), "couple:updated", { coupleId: String(updated._id) });
  return updated;
}

/**
 * Leaves (dissolves) the couple. For privacy, shared conversation history,
 * custom questions and pending challenges are deleted, and photos go back to
 * being private to whoever uploaded them — a future partner never sees them.
 */
export async function leaveCouple(userId: string) {
  await connectDB();
  const couple = await getCoupleForUser(userId);
  if (!couple) throw badRequest("You're not in a couple");
  const partnerId = partnerIdOf(couple, userId);
  const members = [couple.partnerOne, couple.partnerTwo].filter(Boolean);
  await User.updateMany({ _id: { $in: members } }, { $set: { coupleId: null } });
  await Promise.all([
    Message.deleteMany({ coupleId: couple._id }),
    CustomQuestion.deleteMany({ coupleId: couple._id }),
    Challenge.deleteMany({ coupleId: couple._id, status: { $in: ["pending", "active"] } }),
    Media.updateMany({ coupleId: couple._id }, { $set: { coupleId: null } }),
    GameSession.updateMany(
      { coupleId: couple._id, sessionStatus: "active", gameMode: { $in: ["coop", "async"] } },
      { $set: { sessionStatus: "abandoned" }, $unset: { activeKey: 1 } },
    ),
  ]);
  await Couple.updateOne({ _id: couple._id }, { $set: { status: "dissolved", inviteCode: `X-${couple._id}` } });
  if (partnerId) {
    await notify(partnerId, { type: "pairing", title: "Your partner ended the couple connection", body: "You can create a new invite anytime.", link: "/couple" });
    bus.toUser(partnerId, "couple:updated", { coupleId: String(couple._id) });
  }
}

export async function updateCouple(userId: string, data: { coupleName?: string; anniversary?: Date | null }) {
  const couple = await getCoupleForUser(userId);
  if (!couple) throw badRequest("You're not in a couple");
  await Couple.updateOne({ _id: couple._id }, { $set: data });
  const partnerId = partnerIdOf(couple, userId);
  if (partnerId) bus.toUser(partnerId, "couple:updated", { coupleId: String(couple._id) });
}
