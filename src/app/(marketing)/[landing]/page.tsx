import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { GameCard } from "@/components/game/game-card";
import { Faq } from "@/components/marketing/faq";
import { JsonLd } from "@/components/marketing/json-ld";
import { getSeoPage, seoPages } from "@/content/seo";
import { listPublishedGamesSafe } from "@/server/services/catalog";
import { absoluteUrl } from "@/lib/site";

export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return seoPages.map((p) => ({ landing: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ landing: string }> }): Promise<Metadata> {
  const page = getSeoPage((await params).landing);
  if (!page) return {};
  return {
    title: { absolute: `${page.metaTitle} · Twogether` },
    description: page.description,
    alternates: { canonical: `/${page.slug}` },
    openGraph: { title: page.metaTitle, description: page.description, url: absoluteUrl(`/${page.slug}`) },
  };
}

export default async function LandingPage({ params }: { params: Promise<{ landing: string }> }) {
  const page = getSeoPage((await params).landing);
  if (!page) notFound();
  const games = await listPublishedGamesSafe();
  const featured = page.featured.map((s) => games.find((g) => g.slug === s)).filter(Boolean) as typeof games;
  const others = games.filter((g) => !page.featured.includes(g.slug));
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <JsonLd
        data={[
          { "@context": "https://schema.org", "@type": "WebPage", name: page.metaTitle, description: page.description, url: absoluteUrl(`/${page.slug}`) },
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            itemListElement: games.map((g, i) => ({ "@type": "ListItem", position: i + 1, url: absoluteUrl(`/games/${g.slug}`), name: g.name })),
          },
          { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: page.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
        ]}
      />
      <Breadcrumbs items={[{ name: page.title, href: `/${page.slug}` }]} />
      <header className="mt-6 max-w-3xl">
        <h1 className="font-display text-4xl font-semibold leading-tight text-plum sm:text-5xl">{page.h1}</h1>
        {page.intro.map((p) => (
          <p key={p.slice(0, 20)} className="mt-4 text-lg leading-relaxed text-plum/75">
            {p}
          </p>
        ))}
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/signup">
              Play free with your partner <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/games">See all games</Link>
          </Button>
        </div>
      </header>

      <section className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="Recommended games">
        {featured.map((g) => (
          <GameCard key={g.slug} game={g} cta="Discover" />
        ))}
      </section>

      <article className="prose-love mt-14 max-w-3xl">
        {page.sections.map((s) => (
          <section key={s.h2}>
            <h2>{s.h2}</h2>
            {s.p?.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
            {s.list && (
              <ul>
                {s.list.map((li) => (
                  <li key={li}>{li}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </article>

      {others.length > 0 && (
        <section className="mt-12">
          <h2 className="font-display text-2xl font-semibold text-plum">More games to try</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {others.map((g) => (
              <li key={g.slug}>
                <Link href={`/games/${g.slug}`} className="inline-block rounded-full bg-white px-4 py-2 text-sm font-semibold text-plum shadow-sm hover:text-primary">
                  {g.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-14">
        <h2 className="mb-6 font-display text-2xl font-semibold text-plum">Frequently asked</h2>
        <Faq items={page.faq} />
      </section>

      <nav className="mt-14 rounded-3xl bg-white/70 p-6" aria-label="Related pages">
        <h2 className="font-semibold text-plum">Related</h2>
        <ul className="mt-2 flex flex-wrap gap-2">
          {page.related.map((slug) => {
            const r = getSeoPage(slug)!;
            return (
              <li key={slug}>
                <Link href={`/${slug}`} className="inline-block rounded-full bg-secondary px-3 py-1.5 text-sm font-medium text-secondary-foreground">
                  {r.title}
                </Link>
              </li>
            );
          })}
          <li>
            <Link href="/blog" className="inline-block rounded-full bg-accent px-3 py-1.5 text-sm font-medium text-primary">
              Read the blog
            </Link>
          </li>
        </ul>
      </nav>
    </div>
  );
}
