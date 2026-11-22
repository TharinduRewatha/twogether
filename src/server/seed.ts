import { Achievement, GameCategory, Level } from "@/models";
import { listEngines } from "@/games/registry";
import { ACHIEVEMENT_DEFINITIONS } from "./services/achievements";
import { installModule } from "./services/catalog";

export const DEFAULT_CATEGORIES = [
  { slug: "puzzle", name: "Puzzle Games", description: "Piece things together, one clever move at a time.", order: 1 },
  { slug: "brain", name: "Brain Games", description: "Words, logic and quick thinking.", order: 2 },
  { slug: "memory", name: "Memory Games", description: "How good is your memory — and your partner's?", order: 3 },
  { slug: "romantic", name: "Romantic Games", description: "Games that get you talking about each other.", order: 4 },
  { slug: "competitive", name: "Competitive Games", description: "A little friendly rivalry.", order: 5 },
  { slug: "cooperative", name: "Cooperative Games", description: "Team up and win together.", order: 6 },
];

/** Idempotent seeding shared by `npm run seed` and the test-suite. */
export async function seedDatabase(opts: { overwrite?: boolean } = {}) {
  const out: string[] = [];
  for (const c of DEFAULT_CATEGORIES) {
    await GameCategory.updateOne({ slug: c.slug }, opts.overwrite ? { $set: c } : { $setOnInsert: c }, { upsert: true });
  }
  out.push(`${DEFAULT_CATEGORIES.length} categories`);

  const engines = listEngines();
  for (const [i, engine] of engines.entries()) {
    await installModule(engine, { overwrite: opts.overwrite, publish: true, order: i + 1 });
    const n = await Level.countDocuments({ gameSlug: engine.slug });
    out.push(`${engine.meta.name}: ${n} levels`);
  }

  for (const [i, a] of ACHIEVEMENT_DEFINITIONS.entries()) {
    const doc = { ...a, criteria: { type: a.criteria.type, value: a.criteria.value, game: "game" in a.criteria ? a.criteria.game : null }, order: i };
    await Achievement.updateOne({ key: a.key }, opts.overwrite ? { $set: doc } : { $setOnInsert: doc }, { upsert: true });
  }
  out.push(`${ACHIEVEMENT_DEFINITIONS.length} achievements`);
  return out;
}
