import { api } from "@/server/http";
import { connectDB } from "@/lib/db";
import { Notification } from "@/models";
import { oid } from "@/server/services/errors";

export const PATCH = api<{ id: string }>(async ({ user, params }) => {
  await connectDB();
  await Notification.updateOne({ _id: oid(params.id), userId: oid(user.id) }, { $set: { read: true } });
  return { ok: true };
});

export const DELETE = api<{ id: string }>(async ({ user, params }) => {
  await connectDB();
  await Notification.deleteOne({ _id: oid(params.id), userId: oid(user.id) });
  return { ok: true };
});
