import { api, readJson } from "@/server/http";
import { LIMITS } from "@/lib/rate-limit";
import { listActiveSessions, startSession, type StartSessionInput } from "@/server/services/sessions";

export const GET = api(async ({ user }) => ({ sessions: await listActiveSessions(user.id, 30) }));

/** Start a new session or resume the matching in-progress one. */
export const POST = api(async ({ req, user }) => ({ session: await startSession(user.id, await readJson<StartSessionInput>(req)) }), {
  rate: { key: "start", ...LIMITS.write },
});
