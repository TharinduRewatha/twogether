import { api } from "@/server/http";
import { signSocketToken } from "@/server/realtime/token";

/** Short-lived token used by the browser to authenticate its Socket.IO connection. */
export const GET = api(async ({ user }) => ({ token: await signSocketToken(user.id) }));
