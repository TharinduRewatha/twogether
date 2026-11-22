import { api, readJson } from "@/server/http";
import { LIMITS } from "@/lib/rate-limit";
import { createCustomWord, serializeChallenge } from "@/server/services/challenges";

export const POST = api(async ({ req, user }) => ({ challenge: serializeChallenge(await createCustomWord(user.id, await readJson(req)), user.id) }), {
  rate: { key: "challenge", ...LIMITS.write },
});
