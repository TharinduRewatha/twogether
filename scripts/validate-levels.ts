/**
 * Validates every level stored in MongoDB against its game module's schema and
 * checks the engine can build a starting state. Run after editing levels by hand.
 *   npm run validate-levels
 */
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());

import { connectDB, disconnectDB } from "../src/lib/db";
import { Level } from "../src/models";
import { getEngine } from "../src/games/registry";

async function main() {
  await connectDB();
  const levels = await Level.find().sort({ gameSlug: 1, levelNumber: 1 }).lean();
  let bad = 0;
  for (const l of levels) {
    const engine = getEngine(l.gameSlug);
    if (!engine) {
      console.log(`⚠️  ${l.gameSlug} #${l.levelNumber}: no module registered`);
      bad++;
      continue;
    }
    const parsed = engine.configSchema.safeParse(l.configuration);
    if (!parsed.success) {
      console.log(`❌ ${l.gameSlug} #${l.levelNumber}: ${parsed.error.issues.map((i) => i.message).join("; ")}`);
      bad++;
      continue;
    }
    try {
      const players = engine.meta.minPlayers > 1 ? ["a", "b"] : ["a"];
      engine.createInitialState({ seed: "validate", mode: players.length > 1 ? "async" : "solo", players, level: { levelNumber: l.levelNumber, config: parsed.data }, options: engine.optionsSchema.parse({}) });
      console.log(`✅ ${l.gameSlug} #${l.levelNumber} ${l.title}`);
    } catch (e) {
      console.log(`❌ ${l.gameSlug} #${l.levelNumber}: ${(e as Error).message}`);
      bad++;
    }
  }
  console.log(`\n${levels.length - bad}/${levels.length} levels valid`);
  await disconnectDB();
  if (bad) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
