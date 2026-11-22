import Link from "next/link";
import { Heart } from "lucide-react";
import { Logo } from "./logo";
import { SEO_PAGES, site } from "@/lib/site";

const columns = [
  {
    title: "Play",
    links: [
      { href: "/games", label: "All games" },
      { href: "/games/love-puzzle", label: "Love Puzzle" },
      { href: "/games/love-hangman", label: "Love Hangman" },
      { href: "/games/know-me-quiz", label: "How Well Do You Know Me?" },
      { href: "/games/match-my-heart", label: "Match My Heart" },
      { href: "/games/find-my-heart", label: "Find My Heart" },
    ],
  },
  { title: "Discover", links: SEO_PAGES.map((p) => ({ href: `/${p.slug}`, label: p.label })) },
  {
    title: "Twogether",
    links: [
      { href: "/blog", label: "Blog" },
      { href: "/#how-it-works", label: "How it works" },
      { href: "/#faq", label: "FAQ" },
      { href: "/signup", label: "Create an account" },
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms of service" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative mt-24 border-t border-white/80 bg-gradient-to-b from-white/40 to-[#fdeef5]">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.3fr_repeat(3,1fr)]">
        <div className="space-y-4">
          <Logo />
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            Games for two hearts, wherever they are. Play together in real time or take turns across time zones.
          </p>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-plum">{col.title}</h2>
            <ul className="space-y-2">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-muted-foreground transition hover:text-primary">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/80">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-5 py-7 text-center">
          <p className="flex flex-wrap items-center justify-center gap-1.5 text-sm text-plum">
            Made with <Heart className="size-4 animate-[var(--animate-heartbeat)] fill-rose text-rose" aria-label="love" /> by
            <span className="font-display font-semibold text-gradient">{site.creators}</span>
          </p>
          <p className="font-display text-base italic text-plum/80">for all the lovers in the world — near, far, and everywhere in between.</p>
          <p className="text-xs text-muted-foreground">
            © {site.year} {site.name}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
