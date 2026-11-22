import { api, readJson } from "@/server/http";
import { LIMITS } from "@/lib/rate-limit";
import { registerUser } from "@/server/services/auth";

export const POST = api(async ({ req }) => registerUser(await readJson(req)), { auth: false, rate: { key: "register", ...LIMITS.auth } });
