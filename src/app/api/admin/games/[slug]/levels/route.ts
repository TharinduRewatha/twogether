import { api, readJson } from "@/server/http";
import { adminCreateLevel, adminListLevels } from "@/server/services/admin";

export const GET = api<{ slug: string }>(async ({ params }) => ({ levels: await adminListLevels(params.slug) }), { admin: true });

export const POST = api<{ slug: string }>(async ({ req, params }) => ({ level: await adminCreateLevel(params.slug, await readJson(req, 512 * 1024)) }), {
  admin: true,
});
