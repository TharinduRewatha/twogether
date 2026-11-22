import { z } from "zod";
import { api, readJson } from "@/server/http";
import { adminInstallGame, adminListGames } from "@/server/services/admin";

const opts = { admin: true } as const;

export const GET = api(async () => adminListGames(), opts);

/** Install a registered code module into MongoDB (metadata + its initial levels) as a draft. */
export const POST = api(async ({ req }) => {
  const { slug } = z.object({ slug: z.string().regex(/^[a-z0-9-]+$/) }).parse(await readJson(req));
  const game = await adminInstallGame(slug);
  return { ok: true, slug: game.gameSlug };
}, opts);
