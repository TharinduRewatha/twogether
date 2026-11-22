import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Layers } from "lucide-react";
import { Badge, Progress } from "@/components/ui/misc";
import { cn, DIFFICULTY_STYLES, MODE_LABELS } from "@/lib/utils";

export interface GameCardData {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  thumbnail: string;
  difficulty: string;
  totalLevels: number;
  modes: string[];
  categories: string[];
  accent: string;
}

export function GameCard({ game, percent, href, cta = "Play", priority }: { game: GameCardData; percent?: number; href?: string; cta?: string; priority?: boolean }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/80 bg-white/80 shadow-[var(--shadow-soft)] transition duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-glow)]">
      <div className={cn("relative aspect-[16/10] overflow-hidden bg-gradient-to-br", game.accent)}>
        <Image
          src={game.thumbnail}
          alt={`${game.name} game illustration`}
          fill
          sizes="(max-width: 768px) 100vw, 33vw"
          className="object-cover transition duration-500 group-hover:scale-105"
          priority={priority}
          unoptimized={game.thumbnail.endsWith(".svg") || game.thumbnail.startsWith("/api/")}
        />
        <div className="absolute left-3 top-3 flex gap-1.5">
          <Badge className={cn("bg-white/90 ring-1", DIFFICULTY_STYLES[game.difficulty])}>{game.difficulty}</Badge>
          <Badge className="bg-white/90">
            <Layers className="size-3" /> {game.totalLevels} levels
          </Badge>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h3 className="font-display text-xl font-semibold text-plum">{game.name}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{game.description}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {game.modes.map((m) => (
            <span key={m} className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground">
              {MODE_LABELS[m]?.icon} {MODE_LABELS[m]?.label ?? m}
            </span>
          ))}
        </div>
        {percent !== undefined && (
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold text-muted-foreground">
              <span>Progress</span>
              <span>{percent}%</span>
            </div>
            <Progress value={percent} />
          </div>
        )}
        <Link
          href={href ?? `/games/${game.slug}`}
          className="mt-auto inline-flex items-center justify-center gap-2 rounded-full bg-love px-5 py-2.5 text-sm font-semibold text-white shadow-md transition group-hover:gap-3"
          aria-label={`${cta} ${game.name}`}
        >
          {cta} <ArrowRight className="size-4" />
        </Link>
      </div>
    </article>
  );
}
