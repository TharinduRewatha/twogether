import { api, readJson } from "@/server/http";
import { adminDeleteLevel, adminUpdateLevel } from "@/server/services/admin";

export const PATCH = api<{ id: string }>(async ({ req, params }) => ({ level: await adminUpdateLevel(params.id, await readJson(req, 512 * 1024)) }), {
  admin: true,
});

export const DELETE = api<{ id: string }>(async ({ params }) => {
  await adminDeleteLevel(params.id);
  return { ok: true };
}, { admin: true });
