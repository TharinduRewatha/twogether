import { z } from "zod";
import { connectDB } from "@/lib/db";
import {
  Activity,
  Challenge,
  Couple,
  CustomQuestion,
  GameSession,
  Media,
  Message,
  Notification,
  PlayerProgress,
  Report,
  Token,
  User,
  UserAchievement,
  XpLedger,
} from "@/models";
import { leaveCouple, getCoupleForUser } from "./couples";
import { deleteMedia } from "./media";
import { oid } from "./errors";

export const profileInput = z.object({
  username: z.string().trim().min(2).max(32).regex(/^[\p{L}\p{N} ._'-]+$/u).optional(),
  avatar: z.string().regex(/^\/api\/media\/[a-f0-9]{24}$/).nullable().optional(),
  preferences: z
    .object({
      sound: z.boolean().optional(),
      reducedMotion: z.boolean().optional(),
      showOnLeaderboard: z.boolean().optional(),
      emailNotifications: z.boolean().optional(),
    })
    .optional(),
});

export async function updateProfile(userId: string, raw: unknown) {
  await connectDB();
  const input = profileInput.parse(raw);
  const set: Record<string, unknown> = {};
  if (input.username) set.username = input.username;
  if (input.avatar !== undefined) set.avatar = input.avatar;
  for (const [k, v] of Object.entries(input.preferences ?? {})) if (v !== undefined) set[`preferences.${k}`] = v;
  await User.updateOne({ _id: oid(userId) }, { $set: set });
}

/** GDPR-style export of everything we store about the user. */
export async function exportAccount(userId: string) {
  await connectDB();
  const id = oid(userId);
  const [user, progress, sessions, achievements, notifications, media, messages, xp] = await Promise.all([
    User.findById(id).lean(),
    PlayerProgress.find({ userId: id }).lean(),
    GameSession.find({ players: id }).select("-processedActionIds").lean(),
    UserAchievement.find({ userId: id }).lean(),
    Notification.find({ userId: id }).lean(),
    Media.find({ ownerId: id }).select("-data").lean(),
    Message.find({ senderId: id }).lean(),
    XpLedger.find({ userId: id }).lean(),
  ]);
  return { exportedAt: new Date(), user, progress, sessions, achievements, notifications, media, messages, xp };
}

/** Permanently deletes the account and personal data. */
export async function deleteAccount(userId: string) {
  await connectDB();
  const id = oid(userId);
  const couple = await getCoupleForUser(userId);
  if (couple) {
    if (couple.status === "active") await leaveCouple(userId);
    else await Couple.deleteOne({ _id: couple._id });
  }
  const media = await Media.find({ ownerId: id }).select("_id").lean();
  for (const m of media) await deleteMedia(userId, String(m._id)).catch(() => null);
  await Promise.all([
    PlayerProgress.deleteMany({ userId: id }),
    GameSession.deleteMany({ players: id }),
    UserAchievement.deleteMany({ userId: id }),
    Notification.deleteMany({ userId: id }),
    Activity.deleteMany({ actorId: id }),
    Message.deleteMany({ senderId: id }),
    CustomQuestion.deleteMany({ authorId: id }),
    Challenge.deleteMany({ $or: [{ createdBy: id }, { assignedTo: id }] }),
    XpLedger.deleteMany({ userId: id }),
    Token.deleteMany({ userId: id }),
    Report.deleteMany({ reporterId: id }),
  ]);
  await User.deleteOne({ _id: id });
}
