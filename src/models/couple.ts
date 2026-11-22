import { Schema, model, models, type InferSchemaType, type Model, Types } from "mongoose";

const coupleSchema = new Schema(
  {
    partnerOne: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    partnerTwo: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    inviteCode: { type: String, required: true, unique: true },
    coupleName: { type: String, trim: true, maxlength: 60, default: "" },
    status: { type: String, enum: ["pending", "active", "dissolved"], default: "pending", index: true },
    anniversary: { type: Date, default: null },
    sharedXP: { type: Number, default: 0, min: 0 },
    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    lastStreakDay: { type: String, default: null },
    /** last day (YYYY-MM-DD, UTC) each partner played — both needed for a streak day */
    partnerOneLastDay: { type: String, default: null },
    partnerTwoLastDay: { type: String, default: null },
    gamesTogether: { type: Number, default: 0 },
    weeklyClaims: { type: [String], default: [] },
    pairedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

coupleSchema.index({ sharedXP: -1 });

export type CoupleDoc = InferSchemaType<typeof coupleSchema> & { _id: Types.ObjectId; createdAt: Date };
export const Couple: Model<CoupleDoc> = (models.Couple as Model<CoupleDoc>) || model<CoupleDoc>("Couple", coupleSchema);
