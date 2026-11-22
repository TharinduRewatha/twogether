import { NextResponse } from "next/server";
import { z } from "zod";
import { api, readJson } from "@/server/http";
import { deleteMedia, readMedia, updateCaption } from "@/server/services/media";

/** Serves an image after an access-control check (private couple photos never leak). */
export const GET = api<{ id: string }>(
  async ({ user, params }) => {
    const out = await readMedia(params.id, user?.id ?? null);
    if ("redirect" in out && out.redirect) return NextResponse.redirect(out.redirect, { headers: { "Cache-Control": "private, no-store" } });
    const isPublic = out.doc.visibility === "public";
    return new NextResponse(new Uint8Array(out.buffer!), {
      headers: {
        "Content-Type": out.doc.contentType,
        "Cache-Control": isPublic ? "public, max-age=86400" : "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'",
        "X-Robots-Tag": "noindex",
      },
    });
  },
  { auth: false },
);

export const PATCH = api<{ id: string }>(async ({ req, user, params }) => {
  const { caption } = z.object({ caption: z.string().max(140) }).parse(await readJson(req));
  await updateCaption(user.id, params.id, caption);
  return { ok: true };
});

export const DELETE = api<{ id: string }>(async ({ user, params }) => {
  await deleteMedia(user.id, params.id);
  return { ok: true };
});
