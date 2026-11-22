import { api } from "@/server/http";
import { getProgressMap } from "@/server/services/stats";

export const GET = api(async ({ user }) => ({ progress: await getProgressMap(user.id) }));
