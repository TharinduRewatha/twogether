import { api, readJson } from "@/server/http";
import { LIMITS } from "@/lib/rate-limit";
import { joinWithCode } from "@/server/services/couples";

export const POST = api(
  async ({ req, user }) => {
    const { code } = await readJson<{ code?: string }>(req);
    const couple = await joinWithCode(user.id, String(code ?? ""));
    return { ok: true, coupleId: String(couple._id) };
  },
  { rate: { key: "join", ...LIMITS.auth } },
);
