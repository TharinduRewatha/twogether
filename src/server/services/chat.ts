import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Message, User, type MessageDoc } from "@/models";
import { badRequest, oid } from "./errors";
import { getActivePair } from "./couples";
import { bus } from "../realtime/bus";
import { notify } from "./notifications";

export const sendMessageInput = z.object({
  text: z.string().trim().min(1).max(1000),
  clientId: z.string().min(6).max(64).regex(/^[A-Za-z0-9_-]+$/),
});

export function serializeMessage(m: MessageDoc) {
  return {
    id: String(m._id),
    senderId: String(m.senderId),
    text: m.hidden ? "This message was removed" : m.text,
    clientId: m.clientId,
    kind: m.kind,
    createdAt: m.createdAt,
    readAt: m.readAt,
  };
}

/** Saves a chat message (idempotent on clientId) and pushes it to both partners. */
export async function sendMessage(userId: string, raw: unknown) {
  await connectDB();
  const input = sendMessageInput.parse(raw);
  const pair = await getActivePair(userId);
  if (!pair) throw badRequest("Pair with your partner to chat");
  let doc: MessageDoc;
  try {
    doc = (await Message.create({ coupleId: pair.couple._id, senderId: userId, text: input.text, clientId: input.clientId, kind: /^\p{Extended_Pictographic}+$/u.test(input.text) ? "emoji" : "text" })).toObject() as MessageDoc;
  } catch (err) {
    if ((err as { code?: number }).code !== 11000) throw err;
    doc = (await Message.findOne({ coupleId: pair.couple._id, clientId: input.clientId }).lean<MessageDoc>())!;
    return serializeMessage(doc);
  }
  const msg = serializeMessage(doc);
  bus.toCouple(String(pair.couple._id), "chat:message", msg);
  // offline partner → leave an in-app notification (throttled: only if they're not connected)
  if (!bus.isOnline(pair.partnerId)) {
    const me = await User.findById(userId).select("username").lean();
    const recentUnread = await Message.countDocuments({ coupleId: pair.couple._id, senderId: userId, readAt: null, createdAt: { $gte: new Date(Date.now() - 10 * 60_000) } });
    if (recentUnread <= 1) {
      await notify(pair.partnerId, { type: "system", title: `💬 New message from ${me?.username ?? "your partner"}`, body: input.text.slice(0, 120), link: "/dashboard?chat=1" });
    }
  }
  return msg;
}

export async function listMessages(userId: string, opts: { before?: string; limit?: number } = {}) {
  await connectDB();
  const pair = await getActivePair(userId);
  if (!pair) return [];
  const filter: Record<string, unknown> = { coupleId: pair.couple._id };
  if (opts.before) filter._id = { $lt: oid(opts.before) };
  const docs = await Message.find(filter).sort({ _id: -1 }).limit(Math.min(opts.limit ?? 40, 100)).lean<MessageDoc[]>();
  return docs.reverse().map(serializeMessage);
}

export async function markRead(userId: string) {
  await connectDB();
  const pair = await getActivePair(userId);
  if (!pair) return 0;
  const res = await Message.updateMany({ coupleId: pair.couple._id, senderId: oid(pair.partnerId), readAt: null }, { $set: { readAt: new Date() } });
  if (res.modifiedCount) bus.toUser(pair.partnerId, "chat:read", { by: userId, at: new Date() });
  return res.modifiedCount;
}

export async function unreadCount(userId: string) {
  await connectDB();
  const pair = await getActivePair(userId);
  if (!pair) return 0;
  return Message.countDocuments({ coupleId: pair.couple._id, senderId: oid(pair.partnerId), readAt: null });
}
