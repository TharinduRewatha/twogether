import { z } from "zod";
import { api, readJson } from "@/server/http";
import { LIMITS } from "@/lib/rate-limit";
import { connectDB } from "@/lib/db";
import { CustomQuestion, Media, Message, Report } from "@/models";
import { getActivePair } from "@/server/services/couples";
import { forbidden, notFound, oid } from "@/server/services/errors";

const input = z.object({
  targetType: z.enum(["message", "media", "question"]),
  targetId: z.string().regex(/^[a-f0-9]{24}$/),
  reason: z.string().trim().min(3).max(500),
});

/** Users can report content they can see (their couple's messages, photos, questions). */
export const POST = api(
  async ({ req, user }) => {
    await connectDB();
    const body = input.parse(await readJson(req));
    const pair = await getActivePair(user.id);
    if (!pair) throw forbidden();
    const id = oid(body.targetId);
    let target: { authorId: unknown; text: string } | null = null;
    if (body.targetType === "message") {
      const m = await Message.findOne({ _id: id, coupleId: pair.couple._id }).lean();
      if (m) target = { authorId: m.senderId, text: m.text };
    } else if (body.targetType === "media") {
      const m = await Media.findOne({ _id: id, coupleId: pair.couple._id }).lean();
      if (m) target = { authorId: m.ownerId, text: m.caption ?? "" };
    } else {
      const q = await CustomQuestion.findOne({ _id: id, coupleId: pair.couple._id }).lean();
      if (q) target = { authorId: q.authorId, text: q.ask };
    }
    if (!target) throw notFound("Content not found");
    await Report.create({ reporterId: user.id, targetType: body.targetType, targetId: id, targetUserId: target.authorId, reason: body.reason, snapshot: target.text.slice(0, 1000) });
    return { ok: true };
  },
  { rate: { key: "report", ...LIMITS.email } },
);
