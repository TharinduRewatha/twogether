import { api } from "@/server/http";
import { adminListUsers } from "@/server/services/admin";

export const GET = api(async ({ req }) => {
  const sp = req.nextUrl.searchParams;
  return adminListUsers(sp.get("q") ?? undefined, Math.max(1, Number(sp.get("page") ?? 1) || 1));
}, { admin: true });
