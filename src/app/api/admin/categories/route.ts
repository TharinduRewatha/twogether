import { z } from "zod";
import { api, readJson } from "@/server/http";
import { listCategories } from "@/server/services/catalog";
import { adminDeleteCategory, adminUpsertCategory } from "@/server/services/admin";

export const GET = api(async () => ({ categories: await listCategories() }), { admin: true });

export const POST = api(async ({ req }) => {
  await adminUpsertCategory(await readJson(req));
  return { ok: true };
}, { admin: true });

export const DELETE = api(async ({ req }) => {
  const { slug } = z.object({ slug: z.string().regex(/^[a-z0-9-]+$/) }).parse(await readJson(req));
  await adminDeleteCategory(slug);
  return { ok: true };
}, { admin: true });
