import { api } from "@/server/http";
import { listAchievementsFor } from "@/server/services/stats";

export const GET = api(async ({ user }) => ({ achievements: await listAchievementsFor(user.id) }));
