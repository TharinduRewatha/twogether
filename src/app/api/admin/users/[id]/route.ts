import { api, readJson } from "@/server/http";
import { adminUpdateUser } from "@/server/services/admin";

export const PATCH = api<{ id: string }>(async ({ req, user, params }) => {
  await adminUpdateUser(user.id, params.id, await readJson(req));
  return { ok: true };
}, { admin: true });
