import { api, readJson } from "@/server/http";
import { LIMITS } from "@/lib/rate-limit";
import { createDuel, listChallenges, serializeChallenge } from "@/server/services/challenges";

export const GET = api(async ({ user }) => ({ challenges: await listChallenges(user.id) }));

export const POST = api(async ({ req, user }) => ({ challenge: serializeChallenge(await createDuel(user.id, await readJson(req)), user.id) }), {
  rate: { key: "challenge", ...LIMITS.write },
});
