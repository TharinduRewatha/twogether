import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { JsonLd } from "@/components/marketing/json-ld";
import { getPost, posts } from "@/content/blog";
import { absoluteUrl, site } from "@/lib/site";

export const dynamicParams = false;
export function generateStaticParams() {
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { type: "article", title: post.title, description: post.description, publishedTime: post.date, url: absoluteUrl(`/blog/${post.slug}`) },
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  const more = posts.filter((p) => p.slug !== post.slug).slice(0, 3);
  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: post.title,
          description: post.description,
          datePublished: post.date,
          dateModified: post.date,
          author: { "@type": "Organization", name: site.name },
          publisher: { "@type": "Organization", name: site.name, logo: { "@type": "ImageObject", url: absoluteUrl("/icon.svg") } },
          mainEntityOfPage: absoluteUrl(`/blog/${post.slug}`),
        }}
      />
      <Breadcrumbs items={[{ name: "Blog", href: "/blog" }, { name: post.title, href: `/blog/${post.slug}` }]} />
      <article className="mt-6">
        <header>
          <div className="text-5xl" aria-hidden>
            {post.emoji}
          </div>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-tight text-plum sm:text-5xl">{post.title}</h1>
          <p className="mt-3 text-sm font-semibold text-primary">
            <time dateTime={post.date}>{new Date(post.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time> · {post.readingMinutes} min read
          </p>
        </header>
        <div className="prose-love mt-8 rounded-3xl bg-white/70 p-6 sm:p-10">
          {post.body.map((b, i) => (
            <div key={i}>
              {b.h2 && <h2>{b.h2}</h2>}
              {b.h3 && <h3>{b.h3}</h3>}
              {b.p?.map((p) => <p key={p.slice(0, 30)}>{p}</p>)}
              {b.list && (
                <ul>
                  {b.list.map((li) => (
                    <li key={li}>{li}</li>
                  ))}
                </ul>
              )}
              {b.ordered && (
                <ol>
                  {b.ordered.map((li) => (
                    <li key={li}>{li}</li>
                  ))}
                </ol>
              )}
              {b.cta && (
                <p className="mt-6 not-prose">
                  <Button asChild>
                    <Link href={b.cta.href} className="!text-white !no-underline">
                      {b.cta.label}
                    </Link>
                  </Button>
                </p>
              )}
            </div>
          ))}
        </div>
      </article>
      <aside className="mt-12">
        <h2 className="font-display text-2xl font-semibold text-plum">Keep reading</h2>
        <ul className="mt-4 space-y-3">
          {more.map((p) => (
            <li key={p.slug}>
              <Link href={`/blog/${p.slug}`} className="block rounded-2xl bg-white/80 p-4 font-semibold text-plum shadow-sm hover:text-primary">
                {p.emoji} {p.title}
              </Link>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
