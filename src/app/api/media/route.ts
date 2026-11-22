import { api } from "@/server/http";
import { LIMITS } from "@/lib/rate-limit";
import { badRequest } from "@/server/services/errors";
import { listCoupleMedia, MAX_UPLOAD_BYTES, uploadMedia } from "@/server/services/media";

export const GET = api(async ({ req, user }) => ({
  media: await listCoupleMedia(user.id, { before: req.nextUrl.searchParams.get("before") ?? undefined }),
}));

/** multipart/form-data: file, caption?, width?, height? */
export const POST = api(
  async ({ req, user }) => {
    const len = Number(req.headers.get("content-length") ?? 0);
    if (len > MAX_UPLOAD_BYTES + 64 * 1024) throw badRequest("Image is too large (max 3 MB)");
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof Blob)) throw badRequest("Attach an image");
    const buffer = Buffer.from(await file.arrayBuffer());
    const media = await uploadMedia({
      userId: user.id,
      buffer,
      caption: String(form.get("caption") ?? ""),
      width: Number(form.get("width")) || undefined,
      height: Number(form.get("height")) || undefined,
    });
    return { media };
  },
  { rate: { key: "upload", ...LIMITS.upload } },
);
