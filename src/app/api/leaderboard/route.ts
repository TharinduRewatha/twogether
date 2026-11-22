import { api } from "@/server/http";
import { getLeaderboards } from "@/server/services/stats";

export const GET = api(async ({ req, user }) => getLeaderboards(user.id, req.nextUrl.searchParams.get("game") ?? undefined));
