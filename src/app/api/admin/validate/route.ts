import { z } from "zod";
import { api, readJson } from "@/server/http";
import { adminValidateConfig } from "@/server/services/admin";

export const POST = api(async ({ req }) => {
  const { slug, configuration } = z.object({ slug: z.string().regex(/^[a-z0-9-]+$/), configuration: z.unknown() }).parse(await readJson(req, 512 * 1024));
  return adminValidateConfig(slug, configuration);
}, { admin: true });
