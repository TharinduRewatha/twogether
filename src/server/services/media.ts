import { connectDB } from "@/lib/db";
import { Media, type MediaDoc } from "@/models";
import { badRequest, forbidden, notFound, oid, sameId } from "./errors";
import { getCoupleForUser } from "./couples";
import { evaluateAchievements } from "./achievements";
import { logActivity } from "./notifications";

export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024; // images are resized in the browser first
const ALLOWED = { "image/jpeg": [0xff, 0xd8, 0xff], "image/png": [0x89, 0x50, 0x4e, 0x47], "image/webp": [0x52, 0x49, 0x46, 0x46] } as const;
export type AllowedType = keyof typeof ALLOWED;

/** Validates by magic bytes — never trust the client's Content-Type or extension. */
export function sniffImageType(buf: Buffer): AllowedType | null {
  for (const [type, sig] of Object.entries(ALLOWED) as Array<[AllowedType, readonly number[]]>) {
    if (sig.every((b, i) => buf[i] === b)) {
      if (type === "image/webp" && buf.subarray(8, 12).toString("ascii") !== "WEBP") continue;
      return type;
    }
  }
  return null;
}

function cloudinaryEnabled() {
  return process.env.MEDIA_STORAGE === "cloudinary" && process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET;
}

async function cloudinary() {
  const { v2 } = await import("cloudinary");
  v2.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return v2;
}

export async function uploadMedia(opts: {
  userId: string;
  buffer: Buffer;
  caption?: string;
  kind?: "photo" | "thumbnail";
  visibility?: "private" | "public";
  width?: number;
  height?: number;
}) {
  await connectDB();
  if (opts.buffer.length > MAX_UPLOAD_BYTES) throw badRequest("Image is too large (max 3 MB)");
  const type = sniffImageType(opts.buffer);
  if (!type) throw badRequest("Only JPEG, PNG or WebP images are allowed");
  const couple = opts.kind === "thumbnail" ? null : await getCoupleForUser(opts.userId);
  const coupleId = couple && couple.status === "active" ? couple._id : null;

  const base = {
    ownerId: oid(opts.userId),
    coupleId,
    kind: opts.kind ?? "photo",
    visibility: opts.visibility ?? "private",
    contentType: type,
    size: opts.buffer.length,
    width: opts.width,
    height: opts.height,
    caption: (opts.caption ?? "").slice(0, 140),
  };
  let doc;
  if (cloudinaryEnabled()) {
    const cld = await cloudinary();
    const uploaded = await new Promise<{ public_id: string }>((resolve, reject) => {
      cld.uploader
        .upload_stream(
          // private photos use "authenticated" delivery: only signed, expiring URLs work
          { folder: "twogether", type: base.visibility === "public" ? "upload" : "authenticated", resource_type: "image" },
          (err, res) => (err || !res ? reject(err) : resolve(res)),
        )
        .end(opts.buffer);
    });
    doc = await Media.create({ ...base, storage: "cloudinary", cloudinaryPublicId: uploaded.public_id });
  } else {
    doc = await Media.create({ ...base, storage: "mongo", data: opts.buffer });
  }
  if (base.kind === "photo") {
    await evaluateAchievements(opts.userId);
    if (coupleId) await logActivity({ coupleId, actorId: opts.userId, type: "photo", message: "A new photo was added to Our Memories 📸" });
  }
  return serializeMedia(doc.toObject());
}

export function serializeMedia(m: Pick<MediaDoc, "_id" | "caption" | "createdAt" | "ownerId" | "width" | "height">) {
  return { id: String(m._id), url: `/api/media/${m._id}`, caption: m.caption ?? "", createdAt: m.createdAt, ownerId: String(m.ownerId), width: m.width, height: m.height };
}

/** Access control: public media for anyone; private media only for the owner and their partner. */
export async function readMedia(mediaId: string, userId: string | null) {
  await connectDB();
  const doc = await Media.findById(oid(mediaId, "media id")).select("+data").lean<MediaDoc>();
  if (!doc || doc.hidden) throw notFound("Image not found");
  if (doc.visibility !== "public") {
    if (!userId) throw forbidden();
    const owner = sameId(doc.ownerId, userId);
    let partner = false;
    if (!owner && doc.coupleId) {
      const couple = await getCoupleForUser(userId);
      partner = Boolean(couple && couple.status === "active" && sameId(couple._id, doc.coupleId));
    }
    if (!owner && !partner) throw forbidden();
  }
  if (doc.storage === "cloudinary" && doc.cloudinaryPublicId) {
    const cld = await cloudinary();
    const url = cld.url(doc.cloudinaryPublicId, {
      type: doc.visibility === "public" ? "upload" : "authenticated",
      sign_url: true,
      secure: true,
      expires_at: Math.floor(Date.now() / 1000) + 600,
    });
    return { redirect: url as string, doc };
  }
  // lean() returns BSON Binary for Buffer fields
  const raw = doc.data as unknown as Buffer | { buffer: Uint8Array };
  const buffer = Buffer.isBuffer(raw) ? raw : Buffer.from(raw.buffer);
  return { buffer, doc };
}

export async function listCoupleMedia(userId: string, opts: { limit?: number; before?: string } = {}) {
  await connectDB();
  const couple = await getCoupleForUser(userId);
  const scope: Record<string, unknown>[] = [{ ownerId: oid(userId) }];
  if (couple?.status === "active") scope.push({ coupleId: couple._id });
  const filter: Record<string, unknown> = { kind: "photo", hidden: false, $or: scope };
  if (opts.before) filter._id = { $lt: oid(opts.before) };
  const docs = await Media.find(filter).sort({ _id: -1 }).limit(Math.min(opts.limit ?? 24, 60)).lean<MediaDoc[]>();
  return docs.map(serializeMedia);
}

export async function deleteMedia(userId: string, mediaId: string) {
  await connectDB();
  const doc = await Media.findById(oid(mediaId, "media id")).lean<MediaDoc>();
  if (!doc) throw notFound("Image not found");
  if (!sameId(doc.ownerId, userId)) throw forbidden("Only the person who uploaded a photo can delete it");
  if (doc.storage === "cloudinary" && doc.cloudinaryPublicId) {
    const cld = await cloudinary();
    await cld.uploader.destroy(doc.cloudinaryPublicId, { type: doc.visibility === "public" ? "upload" : "authenticated" }).catch(() => null);
  }
  await Media.deleteOne({ _id: doc._id });
}

export async function updateCaption(userId: string, mediaId: string, caption: string) {
  await connectDB();
  const res = await Media.updateOne({ _id: oid(mediaId), ownerId: oid(userId) }, { $set: { caption: caption.slice(0, 140) } });
  if (!res.matchedCount) throw notFound("Image not found");
}
