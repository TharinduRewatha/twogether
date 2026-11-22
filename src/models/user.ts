import { Schema, model, models, type InferSchemaType, type Model, Types } from "mongoose";

const userSchema = new Schema(
  {
    username: { type: String, required: true, trim: true, minlength: 2, maxlength: 32 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    passwordHash: { type: String, select: false },
    avatar: { type: String, default: null },
    role: { type: String, enum: ["user", "admin"], default: "user", index: true },
    provider: { type: String, enum: ["credentials", "google", "apple"], default: "credentials" },
    emailVerified: { type: Date, default: null },
    disabled: { type: Boolean, default: false, index: true },
    lastLogin: { type: Date, default: null },
    coupleId: { type: Schema.Types.ObjectId, ref: "Couple", default: null, index: true },
    xp: { type: Number, default: 0, min: 0 },
    gamesPlayed: { type: Number, default: 0 },
    levelsCompleted: { type: Number, default: 0 },
    streak: {
      current: { type: Number, default: 0 },
      longest: { type: Number, default: 0 },
      lastDay: { type: String, default: null },
    },
    preferences: {
      sound: { type: Boolean, default: true },
      reducedMotion: { type: Boolean, default: false },
      showOnLeaderboard: { type: Boolean, default: true },
      emailNotifications: { type: Boolean, default: false },
    },
  },
  { timestamps: true },
);

userSchema.index({ xp: -1 });

export type UserDoc = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };
export const User: Model<UserDoc> = (models.User as Model<UserDoc>) || model<UserDoc>("User", userSchema);

/** XP → player level (gentle curve) */
export function levelFromXp(xp: number) {
  let level = 1;
  let need = 100;
  let remaining = xp;
  while (remaining >= need) {
    remaining -= need;
    level++;
    need = Math.round(need * 1.15);
  }
  return { level, into: remaining, next: need };
}
