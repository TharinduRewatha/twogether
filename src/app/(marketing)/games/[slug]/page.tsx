import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { JsonLd } from "@/components/marketing/json-ld";
import { LevelSelect } from "@/components/game/level-select";
import { LocalPreview } from "@/components/game/local-preview";
import { GameCard } from "@/components/game/game-card";
import { Badge } from "@/components/ui/misc";
import { getEngine } from "@/games/registry";
import { connectDB } from "@/lib/db";
import { Game, Level } from "@/models";
import { listPublishedGamesSafe } from "@/server/services/catalog";
import { absoluteUrl } from "@/lib/site";
import { cn, DIFFICULTY_STYLES, MODE_LABELS } from "@/lib/utils";

export const revalidate = 300;

async function loadGame(slug: string) {
  const engine = getEngine(slug);
  if (!engine) return null;
  const meta = engine.meta;
  const fallback = {
    name: meta.name,
    tagline: meta.tagline,
    description: meta.description,
    thumbnail: meta.thumbnail,
    difficulty: meta.difficulty,
    modes: meta.supportedModes as string[],
    howToPlay: meta.howToPlay,
    seo: meta.seo,
    accent: meta.accent,
    levels: engine.levels.map((l) => ({ levelNumber: l.levelNumber, title: l.title, difficulty: l.difficulty as string })),
    level1Config: engine.levels[0]?.config as unknown,
  };
  if (!process.env.MONGODB_URI) return fallback;
  try {
    await connectDB();
    const g = await Game.findOne({ gameSlug: slug }).lean();
    if (!g || g.status !== "published" || !g.isActive) return null;
    const levels = await Level.find({ gameSlug: slug, isPublished: true }).sort({ levelNumber: 1 }).select("levelNumber title difficulty configuration").lean();
    return {
      name: g.name,
      tagline: g.tagline ?? "",
      description: g.description,
      thumbnail: g.thumbnail,
      difficulty: g.difficulty ?? "medium",
      modes: (g.enabledModes as string[]).filter((m) => (meta.supportedModes as string[]).includes(m)),
      howToPlay: g.howToPlay?.length ? g.howToPlay : meta.howToPlay,
      seo: g.seo?.title ? { title: g.seo.title, description: g.seo.description ?? "", body: g.seo.body ?? [] } : meta.seo,
      accent: g.accent ?? meta.accent,
      levels: levels.map((l) => ({ levelNumber: l.levelNumber, title: l.title ?? "", difficulty: l.difficulty ?? "medium" })),
      level1Config: levels[0]?.configuration ?? fallback.level1Config,
    };
  } catch {
    return fallback;
  }
}

export async function generateStaticParams() {
  return (await listPublishedGamesSafe()).map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = await loadGame(slug);
  if (!g) return {};
  return {
    title: { absolute: `${g.seo.title} · Twogether` },
    description: g.seo.description,
    alternates: { canonical: `/games/${slug}` },
    openGraph: { title: g.seo.title, description: g.seo.description, url: absoluteUrl(`/games/${slug}`), images: [{ url: g.thumbnail }] },
  };
}

export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await loadGame(slug);
  const engine = getEngine(slug);
  if (!g || !engine) notFound();
  const others = (await listPublishedGamesSafe()).filter((x) => x.slug !== slug).slice(0, 3);
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "VideoGame",
          name: g.name,
          description: g.description,
          url: absoluteUrl(`/games/${slug}`),
          image: absoluteUrl(g.thumbnail),
          genre: engine.meta.categories,
          playMode: g.modes.includes("coop") ? ["SinglePlayer", "CoOp", "MultiPlayer"] : ["SinglePlayer", "MultiPlayer"],
          numberOfPlayers: { "@type": "QuantitativeValue", minValue: engine.meta.minPlayers, maxValue: 2 },
          gamePlatform: ["Web browser", "Mobile web"],
          applicationCategory: "Game",
          offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
        }}
      />
      <Breadcrumbs items={[{ name: "Games", href: "/games" }, { name: g.name, href: `/games/${slug}` }]} />
      <section className="mt-6 grid gap-8 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <div className={cn("relative aspect-[16/10] overflow-hidden rounded-3xl bg-gradient-to-br shadow-[var(--shadow-glow)]", g.accent)}>
            <Image src={g.thumbnail} alt={`${g.name} illustration`} fill priority sizes="(max-width: 1024px) 100vw, 45vw" className="object-cover" unoptimized />
          </div>
          <h1 className="mt-6 font-display text-4xl font-semibold text-plum">{g.name}</h1>
          <p className="mt-1 text-lg font-medium text-primary">{g.tagline}</p>
          <p className="mt-3 leading-relaxed text-plum/75">{g.description}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge className={cn("capitalize ring-1", DIFFICULTY_STYLES[g.difficulty])}>{g.difficulty}</Badge>
            <Badge>{g.levels.length} levels</Badge>
            {g.modes.map((m) => (
              <Badge key={m} className="bg-secondary text-secondary-foreground">
                {MODE_LABELS[m]?.icon} {MODE_LABELS[m]?.label}
              </Badge>
            ))}
          </div>
          <div className="mt-6 rounded-3xl bg-white/75 p-5">
            <h2 className="font-display text-xl font-semibold text-plum">How to play</h2>
            <ol className="mt-3 space-y-2">
              {g.howToPlay.map((s, i) => (
                <li key={s} className="flex gap-3 text-sm text-plum/80">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-love text-xs font-bold text-white">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div className="rounded-[2rem] border border-white bg-white/70 p-5 shadow-[var(--shadow-soft)] sm:p-7">
          <h2 className="mb-4 font-display text-2xl font-semibold text-plum">Play {g.name}</h2>
          <LevelSelect slug={slug} modes={g.modes} minPlayers={engine.meta.minPlayers} fallbackLevels={g.levels} />
        </div>
      </section>

      {engine.meta.previewable && (
        <section className="mt-14" aria-labelledby="preview-heading">
          <h2 id="preview-heading" className="font-display text-2xl font-semibold text-plum">
            Try level 1 right now
          </h2>
          <p className="mb-5 mt-1 text-sm text-muted-foreground">A quick playable preview — no account needed. Progress isn&apos;t saved.</p>
          <div className="rounded-[2rem] bg-white/60 p-4 sm:p-8">
            <LocalPreview slug={slug} config={g.level1Config} />
          </div>
        </section>
      )}

      <article className="prose-love mt-14 max-w-3xl">
        <h2>About {g.name}</h2>
        {g.seo.body.map((p) => (
          <p key={p.slice(0, 24)}>{p}</p>
        ))}
      </article>

      {others.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-5 font-display text-2xl font-semibold text-plum">More games for two</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((o) => (
              <GameCard key={o.slug} game={o} cta="View" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
