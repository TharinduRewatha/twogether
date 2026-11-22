import { api } from "@/server/http";
import { adminListReports } from "@/server/services/admin";

export const GET = api(async ({ req }) => ({ reports: await adminListReports(req.nextUrl.searchParams.get("status") ?? "open") }), { admin: true });
