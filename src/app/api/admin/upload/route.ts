import { api } from "@/server/http";
import { badRequest } from "@/server/services/errors";
import { uploadMedia } from "@/server/services/media";

/** Upload a public image (e.g. a game thumbnail). Returns its URL. */
export const POST = api(async ({ req, user }) => {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof Blob)) throw badRequest("Attach an image");
  const media = await uploadMedia({ userId: user.id, buffer: Buffer.from(await file.arrayBuffer()), kind: "thumbnail", visibility: "public" });
  return { url: media.url };
}, { admin: true });
