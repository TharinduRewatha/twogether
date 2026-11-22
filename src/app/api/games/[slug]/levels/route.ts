import { api } from "@/server/http";
import { getPlayableGame, listLevels } from "@/server/services/catalog";
import { getProgressMap } from "@/server/services/stats";

/** Level list with the signed-in player's progress (unlocked / completed / best). */
export const GET = api<{ slug: string }>(
  async ({ user, params }) => {
    const { game } = await getPlayableGame(params.slug, { allowDraft: user?.role === "admin" });
    const levels = await listLevels(game.gameSlug, user?.role !== "admin");
    const progress = user ? (await getProgressMap(user.id))[game.gameSlug] : undefined;
    return {
      levels: levels.map((l) => ({
        levelNumber: l.levelNumber,
        title: l.title,
        difficulty: l.difficulty,
        rewards: l.rewards,
        isPublished: l.isPublished,
        unlocked: l.levelNumber === 1 || user?.role === "admin" || Boolean(progress?.unlockedLevels.includes(l.levelNumber)),
        completed: Boolean(progress?.completedLevels.includes(l.levelNumber)),
        best: progress?.bestScores[String(l.levelNumber)] ?? null,
      })),
    };
  },
  { auth: false },
);
