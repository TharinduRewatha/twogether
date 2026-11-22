import { api, readJson } from "@/server/http";
import { LIMITS } from "@/lib/rate-limit";
import { listMessages, sendMessage, unreadCount } from "@/server/services/chat";

export const GET = api(async ({ req, user }) => ({
  messages: await listMessages(user.id, { before: req.nextUrl.searchParams.get("before") ?? undefined }),
  unread: await unreadCount(user.id),
}));

/** HTTP fallback for sending (sockets are used when connected) */
export const POST = api(async ({ req, user }) => ({ message: await sendMessage(user.id, await readJson(req)) }), {
  rate: { key: "chat", ...LIMITS.chat },
});
