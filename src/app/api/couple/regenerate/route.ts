import { api } from "@/server/http";
import { regenerateInvite } from "@/server/services/couples";

export const POST = api(async ({ user }) => ({ inviteCode: await regenerateInvite(user.id) }));
