import { api } from "@/server/http";
import { adminStats } from "@/server/services/admin";

export const GET = api(async () => adminStats(), { admin: true });
