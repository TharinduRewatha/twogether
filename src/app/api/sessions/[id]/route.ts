import { api } from "@/server/http";
import { abandonSession, getSessionDTO } from "@/server/services/sessions";

export const GET = api<{ id: string }>(async ({ user, params }) => ({ session: await getSessionDTO(params.id, user.id) }));

export const DELETE = api<{ id: string }>(async ({ user, params }) => {
  await abandonSession(params.id, user.id);
  return { ok: true };
});
