import { api, readJson } from "@/server/http";
import { LIMITS } from "@/lib/rate-limit";
import { requestPasswordReset } from "@/server/services/auth";

export const POST = api(
  async ({ req }) => {
    const { email } = await readJson<{ email?: string }>(req);
    await requestPasswordReset(String(email ?? ""));
    return { ok: true, message: "If an account exists for that email, a reset link is on its way." };
  },
  { auth: false, rate: { key: "forgot", ...LIMITS.email } },
);
