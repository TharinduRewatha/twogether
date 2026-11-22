import { api } from "@/server/http";
import { connectDB } from "@/lib/db";
import { CustomQuestion } from "@/models";
import { getActivePair } from "@/server/services/couples";
import { notFound, oid } from "@/server/services/errors";

export const DELETE = api<{ id: string }>(async ({ user, params }) => {
  await connectDB();
  const pair = await getActivePair(user.id);
  if (!pair) throw notFound("Question not found");
  const res = await CustomQuestion.deleteOne({ _id: oid(params.id), coupleId: pair.couple._id });
  if (!res.deletedCount) throw notFound("Question not found");
  return { ok: true };
});
