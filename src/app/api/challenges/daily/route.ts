import { api } from "@/server/http";
import { getOrCreateDaily, serializeChallenge } from "@/server/services/challenges";

export const GET = api(async ({ user }) => {
  const d = await getOrCreateDaily(user.id);
  return { daily: d ? serializeChallenge(d, user.id) : null };
});
