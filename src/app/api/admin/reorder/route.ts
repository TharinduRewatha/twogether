import { z } from "zod";
import { api, readJson } from "@/server/http";
import { adminReorder } from "@/server/services/admin";

export const POST = api(async ({ req }) => {
  const { slugs } = z.object({ slugs: z.array(z.string()) }).parse(await readJson(req));
  await adminReorder(slugs);
  return { ok: true };
}, { admin: true });
