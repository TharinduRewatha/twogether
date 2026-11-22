import { Schema, model, models, type InferSchemaType, type Model, Types } from "mongoose";

/* ───────── Achievements ───────── */
const achievementSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String, required: true },
    icon: { type: String, default: "🏆" },
    /** evaluated by src/server/services/achievements.ts */
    criteria: {
      type: { type: String, required: true },
      value: { type: Number, default: 1 },
      game: { type: String, default: null },
    },
    rewardXP: { type: Number, default: 50 },
    tier: { type: String, enum: ["bronze", "silver", "gold", "heart"], default: "bronze" },
    order: { type: Number, default: 100 },
  },
  { timestamps: true },
);
export type AchievementDoc = InferSchemaType<typeof achievementSchema> & { _id: Types.ObjectId };
export const Achievement: Model<AchievementDoc> =
  (models.Achievement as Model<AchievementDoc>) || model<AchievementDoc>("Achievement", achievementSchema);

const userAchievementSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  achievementId: { type: Schema.Types.ObjectId, ref: "Achievement", required: true },
  unlockedAt: { type: Date, default: Date.now },
});
userAchievementSchema.index({ userId: 1, achievementId: 1 }, { unique: true });
export type UserAchievementDoc = InferSchemaType<typeof userAchievementSchema> & { _id: Types.ObjectId };
export const UserAchievement: Model<UserAchievementDoc> =
  (models.UserAchievement as Model<UserAchievementDoc>) || model<UserAchievementDoc>("UserAchievement", userAchievementSchema);

/* ───────── Challenges (duels, daily, custom words) ───────── */
const challengeSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: "Couple", default: null, index: true },
    /** owner for daily challenges of users without a partner */
    ownerKey: { type: String, default: null },
    gameId: { type: Schema.Types.ObjectId, ref: "Game", required: true },
    gameSlug: { type: String, required: true },
    levelNumber: { type: Number, required: true },
    type: { type: String, enum: ["duel", "daily", "custom-word"], required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    assignedTo: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    status: { type: String, enum: ["pending", "active", "completed", "declined", "expired"], default: "pending", index: true },
    challengeData: {
      seed: { type: String, required: true },
      message: { type: String, maxlength: 200, default: "" },
      custom: { type: Schema.Types.Mixed, default: null },
    },
    results: [
      {
        userId: { type: Schema.Types.ObjectId, ref: "User" },
        sessionId: { type: Schema.Types.ObjectId, ref: "GameSession" },
        score: Number,
        stars: Number,
        timeMs: Number,
        completedAt: Date,
        _id: false,
      },
    ],
    winnerId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    dailyKey: { type: String, default: null },
    bonusAwarded: { type: Boolean, default: false },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);
challengeSchema.index({ ownerKey: 1, dailyKey: 1 }, { unique: true, partialFilterExpression: { type: "daily" } });
challengeSchema.index({ assignedTo: 1, status: 1, createdAt: -1 });
export type ChallengeDoc = InferSchemaType<typeof challengeSchema> & { _id: Types.ObjectId; createdAt: Date };
export const Challenge: Model<ChallengeDoc> = (models.Challenge as Model<ChallengeDoc>) || model<ChallengeDoc>("Challenge", challengeSchema);

/* ───────── Notifications & activity feed ───────── */
const notificationSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  type: { type: String, required: true },
  title: { type: String, required: true, maxlength: 140 },
  body: { type: String, maxlength: 400, default: "" },
  link: { type: String, default: null },
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});
notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 120 });
export type NotificationDoc = InferSchemaType<typeof notificationSchema> & { _id: Types.ObjectId };
export const Notification: Model<NotificationDoc> =
  (models.Notification as Model<NotificationDoc>) || model<NotificationDoc>("Notification", notificationSchema);

const activitySchema = new Schema({
  coupleId: { type: Schema.Types.ObjectId, ref: "Couple", default: null },
  actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  type: { type: String, required: true },
  message: { type: String, required: true, maxlength: 200 },
  data: { type: Schema.Types.Mixed, default: {} },
  createdAt: { type: Date, default: Date.now },
});
activitySchema.index({ coupleId: 1, createdAt: -1 });
activitySchema.index({ actorId: 1, createdAt: -1 });
export type ActivityDoc = InferSchemaType<typeof activitySchema> & { _id: Types.ObjectId };
export const Activity: Model<ActivityDoc> = (models.Activity as Model<ActivityDoc>) || model<ActivityDoc>("Activity", activitySchema);

/* ───────── XP ledger (auditable, enables weekly leaderboards) ───────── */
const xpLedgerSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  coupleId: { type: Schema.Types.ObjectId, ref: "Couple", default: null },
  amount: { type: Number, required: true },
  reason: { type: String, required: true },
  gameSlug: { type: String, default: null },
  /** idempotency key: the same reward can never be granted twice */
  refKey: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now },
});
xpLedgerSchema.index({ createdAt: -1, coupleId: 1 });
xpLedgerSchema.index({ userId: 1, createdAt: -1 });
export type XpLedgerDoc = InferSchemaType<typeof xpLedgerSchema> & { _id: Types.ObjectId };
export const XpLedger: Model<XpLedgerDoc> = (models.XpLedger as Model<XpLedgerDoc>) || model<XpLedgerDoc>("XpLedger", xpLedgerSchema);
