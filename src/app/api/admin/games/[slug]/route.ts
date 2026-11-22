import { api, readJson } from "@/server/http";
import { adminUpdateGame } from "@/server/services/admin";

export const PATCH = api<{ slug: string }>(async ({ req, params }) => {
  await adminUpdateGame(params.slug, await readJson(req));
  return { ok: true };
}, { admin: true });
