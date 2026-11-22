import { api } from "@/server/http";
import { listPublishedGames, listCategories } from "@/server/services/catalog";

export const GET = api(async () => {
  const [games, categories] = await Promise.all([listPublishedGames(), listCategories()]);
  return { games, categories: categories.map((c) => ({ slug: c.slug, name: c.name })) };
}, { auth: false });
