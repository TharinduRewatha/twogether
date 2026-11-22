import { api, readJson } from "@/server/http";
import { LIMITS } from "@/lib/rate-limit";
import { verifyEmail } from "@/server/services/auth";

export const POST = api(
  async ({ req }) => {
    const { token } = await readJson<{ token?: string }>(req);
    await verifyEmail(String(token ?? ""));
    return { ok: true };
  },
  { auth: false, rate: { key: "verify", ...LIMITS.auth } },
);
