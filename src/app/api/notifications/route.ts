import { api } from "@/server/http";
import { connectDB } from "@/lib/db";
import { Notification } from "@/models";
import { oid } from "@/server/services/errors";

export const GET = api(async ({ req, user }) => {
  await connectDB();
  const unreadOnly = req.nextUrl.searchParams.get("unread") === "1";
  const filter: Record<string, unknown> = { userId: oid(user.id) };
  if (unreadOnly) filter.read = false;
  const [items, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(50).lean(),
    Notification.countDocuments({ userId: oid(user.id), read: false }),
  ]);
  return {
    unread,
    notifications: items.map((n) => ({ id: String(n._id), type: n.type, title: n.title, body: n.body, link: n.link, read: n.read, createdAt: n.createdAt })),
  };
});

/** Mark all as read */
export const PATCH = api(async ({ user }) => {
  await connectDB();
  await Notification.updateMany({ userId: oid(user.id), read: false }, { $set: { read: true } });
  return { ok: true };
});
