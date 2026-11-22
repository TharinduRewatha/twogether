import { z } from "zod";
import { api, readJson } from "@/server/http";
import { createInvite, leaveCouple, updateCouple } from "@/server/services/couples";
import { getDashboard } from "@/server/services/stats";

export const GET = api(async ({ user }) => {
  const d = await getDashboard(user.id);
  return { couple: d.couple, partner: d.partner, me: d.me };
});

export const POST = api(async ({ req, user }) => {
  const { coupleName } = z.object({ coupleName: z.string().trim().max(60).optional() }).parse(await readJson(req));
  const c = await createInvite(user.id, coupleName);
  return { inviteCode: c.inviteCode, status: c.status };
});

export const PATCH = api(async ({ req, user }) => {
  const input = z
    .object({ coupleName: z.string().trim().max(60).optional(), anniversary: z.coerce.date().nullable().optional() })
    .parse(await readJson(req));
  await updateCouple(user.id, input);
  return { ok: true };
});

export const DELETE = api(async ({ user }) => {
  await leaveCouple(user.id);
  return { ok: true };
});
