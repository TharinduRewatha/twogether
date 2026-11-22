import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Clock, Globe2, Heart, MessageCircleHeart, Music2, PhoneCall, RefreshCcw, Sparkles, Trophy, Users, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/misc";
import { HeroIllustration } from "@/components/marketing/hero-illustration";
import { GameCard } from "@/components/game/game-card";
import { Faq } from "@/components/marketing/faq";
import { JsonLd } from "@/components/marketing/json-ld";
import { listPublishedGamesSafe } from "@/server/services/catalog";
import { HOME_FAQ } from "@/content/faq";
import { SEO_PAGES, site } from "@/lib/site";
import { posts } from "@/content/blog";

export const revalidate = 600;

export const metadata: Metadata = {
  title: { absolute: "Twogether — Online Games for Couples & Long-Distance Relationships" },
  description:
    "Distance means nothing when you play together. Free online couple games — co-op photo puzzles, love hangman, a couples quiz, memory matching and mazes — with chat, calls and shared progress.",
  alternates: { canonical: "/" },
};

const steps = [
  { icon: Users, title: "Create your account", text: "Sign up with email, Google or Apple in under a minute." },
  { icon: Heart, title: "Invite your partner", text: "Share your private couple code. One tap and you're connected." },
  { icon: Zap, title: "Play together — or apart", text: "Real-time co-op when you're both online, turn-based fun when you're not." },
  { icon: Trophy, title: "Grow your love streak", text: "Earn XP, unlock achievements and keep your couple streak alive." },
];

const features = [
  { icon: Zap, title: "Real-time co-op", text: "Every move syncs instantly. Solve the same puzzle, flip the same cards, walk the same maze." },
  { icon: Clock, title: "Play across time zones", text: "Asynchronous quizzes, duels and secret-word challenges wait patiently for your partner." },
  { icon: RefreshCcw, title: "Never lose progress", text: "Every move is saved to the cloud. Close the tab, switch phones, pick up exactly where you left off." },
  { icon: MessageCircleHeart, title: "Chat while you play", text: "A cosy built-in chat with typing indicators — no need to juggle apps." },
  { icon: PhoneCall, title: "One-tap voice & video", text: "Call your partner from inside a game. Peer-to-peer, private and free." },
  { icon: Music2, title: "Listen together", text: "Tune into the same internet radio station and hear the same love songs, miles apart." },
];

const benefits = [
  { emoji: "💬", title: "New things to talk about", text: "Quiz reveals and close calls spark conversations that 'how was your day?' never does." },
  { emoji: "🤝", title: "Practice being a team", text: "Co-op puzzles and mazes reward communication, patience and a little strategy." },
  { emoji: "🗓️", title: "A ritual to look forward to", text: "A daily couple challenge and streaks give you a small shared moment every day." },
  { emoji: "😂", title: "Playful rivalry", text: "Duels and leaderboards keep things fun — with bragging rights on the line." },
];

const testimonials = [
  { quote: "We play the daily challenge on my lunch break and her evening. It's become our little ritual.", name: "Sample couple · Colombo & London" },
  { quote: "The quiz reveal had us laughing for twenty minutes. Apparently I don't know his favourite dessert.", name: "Sample couple · Toronto & Manila" },
  { quote: "Co-op mazes on a video call are our new date night.", name: "Sample couple · Berlin & Melbourne" },
];

export default async function HomePage() {
  const games = await listPublishedGamesSafe();
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: HOME_FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />
      {/* ─── Hero ─── */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-12 md:grid-cols-[1.05fr_1fr] md:pt-20">
          <div className="space-y-6">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-primary shadow-sm">
              <Sparkles className="size-3.5" /> Games for couples, anywhere
            </p>
            <h1 className="font-display text-4xl font-semibold leading-[1.05] text-plum sm:text-5xl lg:text-6xl">
              Distance Means Nothing When You <span className="text-gradient">Play Together.</span>
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-plum/75">
              Twogether is a cosy online playground for couples — especially long-distance ones. Solve photo puzzles in real time, take a
              &ldquo;how well do you know me&rdquo; quiz across time zones, duel on the same maze, and chat or call while you play.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href="/signup">
                  Start Playing <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/games">Explore Games</Link>
              </Button>
            </div>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-plum/70">
              <li>💞 Free forever</li>
              <li>📱 Made for phones</li>
              <li>🔒 Private by default</li>
            </ul>
          </div>
          <div className="relative">
            <div className="absolute -inset-6 -z-10 rounded-full bg-gradient-to-br from-rose/30 via-lavender/30 to-peach/40 blur-3xl" />
            <HeroIllustration />
          </div>
        </div>
      </section>

      {/* ─── Featured games ─── */}
      <section className="mx-auto max-w-6xl px-5 py-16" aria-labelledby="games-heading">
        <SectionHeading eyebrow="Featured games" title={<span id="games-heading">Five games, fifty levels, endless date nights</span>} subtitle="Each game grows with you — from gentle warm-ups to genuinely tricky finales." />
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((g, i) => (
            <GameCard key={g.slug} game={g} cta="Learn more" priority={i < 3} />
          ))}
        </div>
      </section>

      {/* ─── How it works ─── */}
      <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16">
        <SectionHeading eyebrow="How it works" title="From hello to high score in four steps" />
        <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.title} className="relative rounded-3xl border border-white bg-white/75 p-6 shadow-sm">
              <span className="absolute right-5 top-5 font-display text-4xl font-semibold text-rose/25">{i + 1}</span>
              <span className="mb-4 inline-flex size-12 items-center justify-center rounded-2xl bg-love text-white shadow-md">
                <s.icon className="size-5" />
              </span>
              <h3 className="font-semibold text-plum">{s.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ─── Multiplayer features ─── */}
      <section className="py-16">
        <div className="mx-auto max-w-6xl px-5">
          <div className="rounded-[2.5rem] bg-gradient-to-br from-[#fbe3ef] via-[#efe6ff] to-[#ffeede] p-6 sm:p-12">
            <SectionHeading eyebrow="Built for two" title="Multiplayer that actually feels like being together" subtitle="Whether you're both online or hours apart, every game has a way to play as a couple." />
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f) => (
                <div key={f.title} className="rounded-3xl bg-white/80 p-6 shadow-sm">
                  <f.icon className="mb-3 size-6 text-primary" />
                  <h3 className="font-semibold text-plum">{f.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── Why couples love it / benefits ─── */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <SectionHeading eyebrow="Why couples love it" title="Small games, big feelings" subtitle="Playing together is one of the simplest ways to feel close when you can't be in the same room." />
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {benefits.map((b) => (
            <div key={b.title} className="flex gap-4 rounded-3xl border border-white bg-white/75 p-6 shadow-sm">
              <span className="text-3xl" aria-hidden>
                {b.emoji}
              </span>
              <div>
                <h3 className="font-semibold text-plum">{b.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{b.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Testimonials (clearly marked samples) ─── */}
      <section className="mx-auto max-w-6xl px-5 py-16" aria-labelledby="testimonials-heading">
        <SectionHeading eyebrow="Sample testimonials" title={<span id="testimonials-heading">What we hope you&apos;ll say</span>} subtitle="These are illustrative examples, not real reviews — we'll replace them with real stories from couples soon." />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {testimonials.map((t) => (
            <figure key={t.name} className="relative rounded-3xl border border-white bg-white/80 p-6 shadow-sm">
              <span className="absolute right-4 top-4 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Sample</span>
              <blockquote className="font-display text-lg leading-snug text-plum">&ldquo;{t.quote}&rdquo;</blockquote>
              <figcaption className="mt-4 text-sm text-muted-foreground">— {t.name}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* ─── FAQ ─── */}
      <section id="faq" className="scroll-mt-20 px-5 py-16">
        <SectionHeading eyebrow="FAQ" title="Questions couples ask us" className="mb-10" />
        <Faq items={HOME_FAQ} />
      </section>

      {/* ─── Explore (internal links) ─── */}
      <section className="mx-auto max-w-6xl px-5 py-8">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-3xl bg-white/70 p-6">
            <h2 className="font-display text-xl font-semibold text-plum">Find the right game for you two</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {SEO_PAGES.map((p) => (
                <li key={p.slug}>
                  <Link href={`/${p.slug}`} className="inline-block rounded-full bg-secondary px-3 py-1.5 text-sm font-medium text-secondary-foreground hover:bg-[#e5daff]">
                    {p.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl bg-white/70 p-6">
            <h2 className="font-display text-xl font-semibold text-plum">From the blog</h2>
            <ul className="mt-3 space-y-2">
              {posts.slice(0, 4).map((p) => (
                <li key={p.slug}>
                  <Link href={`/blog/${p.slug}`} className="text-sm font-medium text-plum/80 hover:text-primary">
                    {p.title} →
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ─── Final CTA ─── */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-love p-10 text-center text-white shadow-[var(--shadow-glow)] sm:p-16">
          <Globe2 className="absolute -left-6 -top-6 size-40 opacity-10" />
          <Heart className="absolute -bottom-8 -right-6 size-48 opacity-10" />
          <h2 className="font-display text-3xl font-semibold sm:text-5xl">Your next date night is one link away.</h2>
          <p className="mx-auto mt-4 max-w-xl text-white/85">Create your free account, send your partner a code, and play your first game together in minutes.</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" variant="outline" className="border-white bg-white text-plum hover:bg-white/90">
              <Link href="/signup">Start Playing — it&apos;s free</Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="text-white hover:bg-white/15">
              <Link href="/games">Browse the games</Link>
            </Button>
          </div>
          <p className="mt-6 text-xs text-white/70">{site.name} works on phones, tablets and computers — no download needed.</p>
        </div>
      </section>
    </>
  );
}
