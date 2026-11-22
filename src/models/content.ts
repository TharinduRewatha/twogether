import { Schema, model, models, type InferSchemaType, type Model, Types } from "mongoose";

/* ───────── Media (couple photos, admin thumbnails) ───────── */
const mediaSchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  coupleId: { type: Schema.Types.ObjectId, ref: "Couple", default: null, index: true },
  kind: { type: String, enum: ["photo", "thumbnail"], default: "photo" },
  /** private: owner + partner only; public: admin-uploaded game art */
  visibility: { type: String, enum: ["private", "public"], default: "private" },
  storage: { type: String, enum: ["mongo", "cloudinary"], default: "mongo" },
  data: { type: Buffer, select: false },
  cloudinaryPublicId: { type: String, default: null },
  contentType: { type: String, required: true },
  size: { type: Number, required: true },
  width: Number,
  height: Number,
  caption: { type: String, maxlength: 140, default: "" },
  hidden: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});
mediaSchema.index({ coupleId: 1, createdAt: -1 });
export type MediaDoc = InferSchemaType<typeof mediaSchema> & { _id: Types.ObjectId };
export const Media: Model<MediaDoc> = (models.Media as Model<MediaDoc>) || model<MediaDoc>("Media", mediaSchema);

/* ───────── Couple chat ───────── */
const messageSchema = new Schema({
  coupleId: { type: Schema.Types.ObjectId, ref: "Couple", required: true },
  senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  text: { type: String, required: true, maxlength: 1000 },
  /** client-generated id → duplicate sends are ignored */
  clientId: { type: String, required: true },
  kind: { type: String, enum: ["text", "emoji", "system"], default: "text" },
  hidden: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  readAt: { type: Date, default: null },
});
messageSchema.index({ coupleId: 1, createdAt: -1 });
messageSchema.index({ coupleId: 1, clientId: 1 }, { unique: true });
export type MessageDoc = InferSchemaType<typeof messageSchema> & { _id: Types.ObjectId };
export const Message: Model<MessageDoc> = (models.Message as Model<MessageDoc>) || model<MessageDoc>("Message", messageSchema);

/* ───────── Couple-authored quiz questions ───────── */
const customQuestionSchema = new Schema({
  coupleId: { type: Schema.Types.ObjectId, ref: "Couple", required: true, index: true },
  authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  gameSlug: { type: String, default: "know-me-quiz" },
  category: { type: String, default: "Custom", maxlength: 40 },
  ask: { type: String, required: true, maxlength: 200 },
  guess: { type: String, required: true, maxlength: 200 },
  type: { type: String, enum: ["choice", "text"], default: "text" },
  options: { type: [String], default: undefined },
  hidden: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});
export type CustomQuestionDoc = InferSchemaType<typeof customQuestionSchema> & { _id: Types.ObjectId };
export const CustomQuestion: Model<CustomQuestionDoc> =
  (models.CustomQuestion as Model<CustomQuestionDoc>) || model<CustomQuestionDoc>("CustomQuestion", customQuestionSchema);

/* ───────── One-time tokens (email verification, password reset) ───────── */
const tokenSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  type: { type: String, enum: ["verify", "reset"], required: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
});
tokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export type TokenDoc = InferSchemaType<typeof tokenSchema> & { _id: Types.ObjectId };
export const Token: Model<TokenDoc> = (models.Token as Model<TokenDoc>) || model<TokenDoc>("Token", tokenSchema);

/* ───────── Content reports (moderation) ───────── */
const reportSchema = new Schema({
  reporterId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  targetType: { type: String, enum: ["message", "media", "question", "challenge", "user"], required: true },
  targetId: { type: Schema.Types.ObjectId, required: true },
  targetUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  reason: { type: String, required: true, maxlength: 500 },
  snapshot: { type: String, maxlength: 1000, default: "" },
  status: { type: String, enum: ["open", "resolved", "dismissed"], default: "open", index: true },
  resolution: { type: String, maxlength: 500, default: "" },
  createdAt: { type: Date, default: Date.now },
  resolvedAt: { type: Date, default: null },
});
export type ReportDoc = InferSchemaType<typeof reportSchema> & { _id: Types.ObjectId };
export const Report: Model<ReportDoc> = (models.Report as Model<ReportDoc>) || model<ReportDoc>("Report", reportSchema);
