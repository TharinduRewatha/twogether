import { Schema, model, models, type InferSchemaType, type Model, Types } from "mongoose";

/**
 * Admin-editable game metadata. The game's mechanics live in a code module
 * registered under the same `gameSlug` (see src/games/registry.ts).
 */
const gameSchema = new Schema(
  {
    gameSlug: { type: String, required: true, unique: true, match: /^[a-z0-9-]+$/ },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    tagline: { type: String, trim: true, maxlength: 160, default: "" },
    description: { type: String, required: true, maxlength: 1000 },
    thumbnail: { type: String, required: true },
    category: { type: [String], default: [], index: true },
    difficulty: { type: String, enum: ["easy", "medium", "hard", "expert"], default: "medium" },
    /** modes the module supports (from code) */
    supportedModes: { type: [String], default: ["solo"] },
    /** modes an admin has enabled (subset of supportedModes) */
    enabledModes: { type: [String], default: ["solo"] },
    minPlayers: { type: Number, default: 1 },
    totalLevels: { type: Number, default: 0 },
    status: { type: String, enum: ["draft", "published", "archived"], default: "draft", index: true },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 100, index: true },
    accent: { type: String, default: "from-pink-300 via-rose-200 to-violet-300" },
    howToPlay: { type: [String], default: [] },
    previewable: { type: Boolean, default: false },
    seo: {
      title: { type: String, default: "" },
      description: { type: String, default: "" },
      body: { type: [String], default: [] },
    },
    playCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export type GameDoc = InferSchemaType<typeof gameSchema> & { _id: Types.ObjectId; updatedAt: Date };
export const Game: Model<GameDoc> = (models.Game as Model<GameDoc>) || model<GameDoc>("Game", gameSchema);

const categorySchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, match: /^[a-z0-9-]+$/ },
    name: { type: String, required: true, maxlength: 40 },
    description: { type: String, maxlength: 200, default: "" },
    order: { type: Number, default: 100 },
  },
  { timestamps: true },
);
export type GameCategoryDoc = InferSchemaType<typeof categorySchema> & { _id: Types.ObjectId };
export const GameCategory: Model<GameCategoryDoc> =
  (models.GameCategory as Model<GameCategoryDoc>) || model<GameCategoryDoc>("GameCategory", categorySchema);

const levelSchema = new Schema(
  {
    gameId: { type: Schema.Types.ObjectId, ref: "Game", required: true },
    gameSlug: { type: String, required: true },
    levelNumber: { type: Number, required: true, min: 1, max: 999 },
    title: { type: String, default: "" },
    difficulty: { type: String, enum: ["easy", "medium", "hard", "expert"], default: "medium" },
    /** validated against the module's `configSchema` on every write */
    configuration: { type: Schema.Types.Mixed, required: true },
    /** optional fixed starting state (rarely needed: engines build it from config + seed) */
    initialGameState: { type: Schema.Types.Mixed, default: null },
    rewards: {
      xp: { type: Number, default: 50, min: 0, max: 10000 },
      perfectBonus: { type: Number, default: 20, min: 0, max: 10000 },
    },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true, minimize: false },
);
levelSchema.index({ gameId: 1, levelNumber: 1 }, { unique: true });
levelSchema.index({ gameSlug: 1, isPublished: 1, levelNumber: 1 });

export type LevelDoc = InferSchemaType<typeof levelSchema> & { _id: Types.ObjectId };
export const Level: Model<LevelDoc> = (models.Level as Model<LevelDoc>) || model<LevelDoc>("Level", levelSchema);
