import { api, readJson } from "@/server/http";
import { LIMITS } from "@/lib/rate-limit";
import { resetPassword } from "@/server/services/auth";

export const POST = api(
  async ({ req }) => {
    const { token, password } = await readJson<{ token?: string; password?: string }>(req);
    await resetPassword(String(token ?? ""), String(password ?? ""));
    return { ok: true };
  },
  { auth: false, rate: { key: "reset", ...LIMITS.auth } },
);
