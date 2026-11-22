/**
 * Seeds MongoDB with everything the platform needs:
 *   - game categories
 *   - every registered game module (metadata + all levels, validated)
 *   - achievements
 *
 *   npm run seed          → idempotent: inserts what's missing, keeps admin edits
 *   npm run seed:reset    → overwrites game metadata & level configs with the code defaults
 */
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());

import { connectDB, disconnectDB } from "../src/lib/db";
import { seedDatabase } from "../src/server/seed";

async function main() {
  const reset = process.argv.includes("--reset");
  await connectDB();
  console.log(`🌱 Seeding${reset ? " (reset mode — overwriting game metadata & levels)" : ""}…`);
  const summary = await seedDatabase({ overwrite: reset });
  for (const line of summary) console.log("  " + line);
  console.log("✅ Done");
  await disconnectDB();
}

main().catch(async (err) => {
  console.error("❌ Seed failed:", err);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
