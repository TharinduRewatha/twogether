import { api } from "@/server/http";
import { markRead } from "@/server/services/chat";

export const POST = api(async ({ user }) => ({ count: await markRead(user.id) }));
