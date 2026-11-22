import { Types } from "mongoose";
import { Activity, Notification } from "@/models";
import { bus } from "../realtime/bus";

export type NotificationType =
  | "challenge"
  | "turn"
  | "partner_completed"
  | "beat_score"
  | "achievement"
  | "pairing"
  | "coop_invite"
  | "daily"
  | "weekly"
  | "system";

export async function notify(
  userId: Types.ObjectId | string,
  n: { type: NotificationType; title: string; body?: string; link?: string | null },
) {
  const doc = await Notification.create({ userId, ...n });
  bus.toUser(String(userId), "notification:new", {
    id: String(doc._id),
    type: doc.type,
    title: doc.title,
    body: doc.body,
    link: doc.link,
    read: false,
    createdAt: doc.createdAt,
  });
  return doc;
}

export async function logActivity(a: {
  coupleId: Types.ObjectId | string | null;
  actorId: Types.ObjectId | string;
  type: string;
  message: string;
  data?: Record<string, unknown>;
}) {
  const doc = await Activity.create(a);
  if (a.coupleId) {
    bus.toCouple(String(a.coupleId), "activity:new", {
      id: String(doc._id),
      actorId: String(a.actorId),
      type: a.type,
      message: a.message,
      data: a.data ?? {},
      createdAt: doc.createdAt,
    });
  }
  return doc;
}
