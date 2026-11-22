import { NextResponse } from "next/server";
import { z } from "zod";
import { api, readJson } from "@/server/http";
import { connectDB } from "@/lib/db";
import { User } from "@/models";
import { deleteAccount, exportAccount, updateProfile } from "@/server/services/account";
import { badRequest } from "@/server/services/errors";

export const GET = api(async ({ req, user }) => {
  if (req.nextUrl.searchParams.get("export") === "1") {
    const data = await exportAccount(user.id);
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="twogether-export.json"` },
    });
  }
  await connectDB();
  const u = await User.findById(user.id).select("username email avatar preferences emailVerified provider role").lean();
  return { account: { ...u, id: user.id } };
});

export const PATCH = api(async ({ req, user }) => {
  await updateProfile(user.id, await readJson(req));
  return { ok: true };
});

export const DELETE = api(async ({ req, user }) => {
  const { confirm } = z.object({ confirm: z.string() }).parse(await readJson(req));
  if (confirm !== "DELETE") throw badRequest('Type "DELETE" to confirm');
  await deleteAccount(user.id);
  return { ok: true };
});
