import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { Game } from "@/models";
import { getEngine } from "@/games/registry";
import { listCategories } from "@/server/services/catalog";
import { GameEditor } from "@/components/admin/game-editor";

export default async function AdminGamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await connectDB();
  const g = await Game.findOne({ gameSlug: slug }).lean();
  if (!g) notFound();
  const categories = await listCategories();
  return (
    <GameEditor
      categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
      initial={{
        slug: g.gameSlug,
        name: g.name,
        tagline: g.tagline ?? "",
        description: g.description,
        thumbnail: g.thumbnail,
        categories: g.category ?? [],
        difficulty: g.difficulty ?? "medium",
        enabledModes: g.enabledModes ?? [],
        supportedModes: (getEngine(slug)?.meta.supportedModes as string[]) ?? g.supportedModes ?? [],
        status: g.status,
        isActive: g.isActive,
        accent: g.accent ?? "",
      }}
    />
  );
}
