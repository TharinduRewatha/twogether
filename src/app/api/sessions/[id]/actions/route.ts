import { api, readJson } from "@/server/http";
import { LIMITS } from "@/lib/rate-limit";
import { applySessionAction } from "@/server/services/sessions";

/** HTTP fallback for game actions (the socket path calls the same service). */
export const POST = api<{ id: string }>(async ({ req, user, params }) => applySessionAction(params.id, user.id, await readJson(req)), {
  rate: { key: "action", ...LIMITS.action },
});
