import { api, readJson } from "@/server/http";
import { adminResolveReport } from "@/server/services/admin";

export const PATCH = api<{ id: string }>(async ({ req, params }) => {
  await adminResolveReport(params.id, await readJson(req));
  return { ok: true };
}, { admin: true });
