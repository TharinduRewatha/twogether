import { api } from "@/server/http";
import { declineChallenge } from "@/server/services/challenges";

export const POST = api<{ id: string }>(async ({ user, params }) => {
  await declineChallenge(user.id, params.id);
  return { ok: true };
});
