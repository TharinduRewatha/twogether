import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";
import { seoPages } from "@/content/seo";
import { posts } from "@/content/blog";
import { listPublishedGamesSafe } from "@/server/services/catalog";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const games = await listPublishedGamesSafe();
  const now = new Date();
  return [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/games"), lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    ...games.map((g) => ({ url: absoluteUrl(`/games/${g.slug}`), lastModified: now, changeFrequency: "monthly" as const, priority: 0.8 })),
    ...seoPages.map((p) => ({ url: absoluteUrl(`/${p.slug}`), lastModified: now, changeFrequency: "monthly" as const, priority: 0.8 })),
    { url: absoluteUrl("/blog"), lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    ...posts.map((p) => ({ url: absoluteUrl(`/blog/${p.slug}`), lastModified: new Date(p.date), changeFrequency: "yearly" as const, priority: 0.6 })),
    { url: absoluteUrl("/privacy"), changeFrequency: "yearly", priority: 0.2 },
    { url: absoluteUrl("/terms"), changeFrequency: "yearly", priority: 0.2 },
  ];
}
