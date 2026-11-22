import { Schema, model, models, type InferSchemaType, type Model, Types } from "mongoose";

const gameSessionSchema = new Schema(
  {
    gameId: { type: Schema.Types.ObjectId, ref: "Game", required: true },
    gameSlug: { type: String, required: true },
    levelId: { type: Schema.Types.ObjectId, ref: "Level", required: true },
    levelNumber: { type: Number, required: true },
    coupleId: { type: Schema.Types.ObjectId, ref: "Couple", default: null, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    /** seat order matters: index = player slot inside the engine */
    players: { type: [Schema.Types.ObjectId], ref: "User", required: true, index: true },
    gameMode: { type: String, enum: ["solo", "coop", "competitive", "async"], required: true },
    sessionStatus: { type: String, enum: ["active", "completed", "failed", "abandoned"], default: "active", index: true },
    currentGameState: { type: Schema.Types.Mixed, required: true },
    currentPlayerTurn: { type: Number, default: null },
    progress: { type: Number, default: 0 },
    seed: { type: String, required: true },
    options: { type: Schema.Types.Mixed, default: {} },
    /** optimistic concurrency: every accepted action increments it */
    version: { type: Number, default: 0 },
    /** active play time, idle gaps capped (untimed games) */
    activeMs: { type: Number, default: 0 },
    firstActionAt: { type: Date, default: null },
    lastActionAt: { type: Date, default: null },
    /** recent client action ids for idempotency (duplicate / replayed events) */
    processedActionIds: { type: [String], default: [] },
    /**
     * Uniqueness guard for "one active session per player/couple per level & mode".
     * Unset when the session ends (sparse unique index).
     */
    activeKey: { type: String, default: undefined },
    challengeId: { type: Schema.Types.ObjectId, ref: "Challenge", default: null, index: true },
    result: {
      score: Number,
      stars: Number,
      perfect: Boolean,
      stats: Schema.Types.Mixed,
      xpAwarded: Number,
      playerScores: Schema.Types.Mixed,
    },
    startedAt: { type: Date, default: Date.now },
    lastPlayedAt: { type: Date, default: Date.now, index: true },
    completedAt: { type: Date, default: null },
  },
  { minimize: false },
);
gameSessionSchema.index({ activeKey: 1 }, { unique: true, sparse: true });
gameSessionSchema.index({ players: 1, sessionStatus: 1, lastPlayedAt: -1 });
gameSessionSchema.index({ coupleId: 1, sessionStatus: 1, completedAt: -1 });

export type GameSessionDoc = InferSchemaType<typeof gameSessionSchema> & { _id: Types.ObjectId };
export const GameSession: Model<GameSessionDoc> =
  (models.GameSession as Model<GameSessionDoc>) || model<GameSessionDoc>("GameSession", gameSessionSchema);

const gameEventSchema = new Schema({
  sessionId: { type: Schema.Types.ObjectId, ref: "GameSession", required: true, index: true },
  playerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  eventType: { type: String, required: true },
  eventData: { type: Schema.Types.Mixed, default: {} },
  version: { type: Number },
  timestamp: { type: Date, default: Date.now },
});
// keep the move log for 180 days
gameEventSchema.index({ timestamp: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 });
export type GameEventDoc = InferSchemaType<typeof gameEventSchema> & { _id: Types.ObjectId };
export const GameEvent: Model<GameEventDoc> =
  (models.GameEvent as Model<GameEventDoc>) || model<GameEventDoc>("GameEvent", gameEventSchema);

const playerProgressSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    coupleId: { type: Schema.Types.ObjectId, ref: "Couple", default: null },
    gameId: { type: Schema.Types.ObjectId, ref: "Game", required: true },
    gameSlug: { type: String, required: true },
    currentLevel: { type: Number, default: 1 },
    completedLevels: { type: [Number], default: [] },
    unlockedLevels: { type: [Number], default: [1] },
    totalXP: { type: Number, default: 0 },
    /** { "<levelNumber>": { score, stars, timeMs, moves, achievedAt } } */
    bestScores: { type: Schema.Types.Mixed, default: {} },
    timesPlayed: { type: Number, default: 0 },
    lastPlayedAt: { type: Date, default: null },
  },
  { timestamps: true, minimize: false },
);
// one progress record per user per game — prevents duplicates
playerProgressSchema.index({ userId: 1, gameId: 1 }, { unique: true });
playerProgressSchema.index({ gameSlug: 1, totalXP: -1 });
export type PlayerProgressDoc = InferSchemaType<typeof playerProgressSchema> & { _id: Types.ObjectId };
export const PlayerProgress: Model<PlayerProgressDoc> =
  (models.PlayerProgress as Model<PlayerProgressDoc>) || model<PlayerProgressDoc>("PlayerProgress", playerProgressSchema);
