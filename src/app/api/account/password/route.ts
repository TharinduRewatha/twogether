import { z } from "zod";
import { api, readJson } from "@/server/http";
import { LIMITS } from "@/lib/rate-limit";
import { changePassword } from "@/server/services/auth";

export const POST = api(
  async ({ req, user }) => {
    const { current, next } = z.object({ current: z.string().max(128).default(""), next: z.string().max(128) }).parse(await readJson(req));
    await changePassword(user.id, current, next);
    return { ok: true };
  },
  { rate: { key: "password", ...LIMITS.auth } },
);
