import { z } from "zod";
import { api, readJson } from "@/server/http";
import { connectDB } from "@/lib/db";
import { CustomQuestion } from "@/models";
import { getActivePair } from "@/server/services/couples";
import { badRequest } from "@/server/services/errors";

const inputSchema = z.object({
  category: z.string().trim().min(1).max(40).default("Custom"),
  ask: z.string().trim().min(3).max(200),
  guess: z.string().trim().min(3).max(200),
  type: z.enum(["choice", "text"]),
  options: z.array(z.string().trim().min(1).max(80)).max(6).optional(),
});

export const GET = api(async ({ user }) => {
  await connectDB();
  const pair = await getActivePair(user.id);
  if (!pair) return { questions: [] };
  const docs = await CustomQuestion.find({ coupleId: pair.couple._id, hidden: false }).sort({ createdAt: -1 }).lean();
  return { questions: docs.map((d) => ({ id: String(d._id), authorId: String(d.authorId), category: d.category, ask: d.ask, guess: d.guess, type: d.type, options: d.options ?? [] })) };
});

export const POST = api(async ({ req, user }) => {
  await connectDB();
  const pair = await getActivePair(user.id);
  if (!pair) throw badRequest("Pair with your partner to write custom questions");
  const raw = inputSchema.parse(await readJson(req));
  if (raw.type === "choice" && (raw.options?.length ?? 0) < 2) throw badRequest("Add at least 2 options");
  if ((await CustomQuestion.countDocuments({ coupleId: pair.couple._id })) >= 100) throw badRequest("You've reached 100 custom questions");
  const doc = await CustomQuestion.create({ ...raw, options: raw.type === "choice" ? raw.options : undefined, coupleId: pair.couple._id, authorId: user.id, gameSlug: "know-me-quiz" });
  return { id: String(doc._id) };
});
