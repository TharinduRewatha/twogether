import { api } from "@/server/http";
import { connectDB } from "@/lib/db";
import { Activity } from "@/models";
import { getCoupleForUser } from "@/server/services/couples";
import { oid } from "@/server/services/errors";

export const GET = api(async ({ req, user }) => {
  await connectDB();
  const couple = await getCoupleForUser(user.id);
  const before = req.nextUrl.searchParams.get("before");
  const filter: Record<string, unknown> = couple?.status === "active" ? { coupleId: couple._id } : { actorId: oid(user.id) };
  if (before) filter._id = { $lt: oid(before) };
  const items = await Activity.find(filter).sort({ _id: -1 }).limit(30).lean();
  return { activity: items.map((a) => ({ id: String(a._id), actorId: String(a.actorId), type: a.type, message: a.message, createdAt: a.createdAt })) };
});
