import Link from "next/link";
import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { posts } from "@/content/blog";

export const metadata: Metadata = {
  title: "Blog — Ideas for Couples & Long-Distance Relationships",
  description: "Game ideas, date-night inspiration and practical advice for staying close in a long-distance relationship.",
  alternates: { canonical: "/blog" },
};

export default function BlogIndex() {
  const sorted = [...posts].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <Breadcrumbs items={[{ name: "Blog", href: "/blog" }]} />
      <h1 className="mt-6 font-display text-4xl font-semibold text-plum sm:text-5xl">The Twogether blog</h1>
      <p className="mt-3 max-w-2xl text-lg text-plum/75">Ideas for playing, talking and staying close — wherever you both are.</p>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {sorted.map((p) => (
          <article key={p.slug} className="group rounded-3xl border border-white bg-white/80 p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-[var(--shadow-glow)]">
            <div className="text-4xl" aria-hidden>
              {p.emoji}
            </div>
            <h2 className="mt-3 font-display text-2xl font-semibold leading-snug text-plum">
              <Link href={`/blog/${p.slug}`} className="after:absolute after:inset-0">
                {p.title}
              </Link>
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.description}</p>
            <p className="mt-4 text-xs font-semibold text-primary">
              <time dateTime={p.date}>{new Date(p.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time> · {p.readingMinutes} min read
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
