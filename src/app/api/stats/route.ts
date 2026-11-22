import { api } from "@/server/http";
import { getCoupleStats, getDashboard } from "@/server/services/stats";

export const GET = api(async ({ req, user }) =>
  req.nextUrl.searchParams.get("view") === "couple" ? getCoupleStats(user.id) : getDashboard(user.id),
);
