/** Promote an existing user to admin:  npm run make-admin -- someone@example.com */
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());

import { connectDB, disconnectDB } from "../src/lib/db";
import { User } from "../src/models";

async function main() {
  const email = process.argv[2]?.toLowerCase();
  if (!email) throw new Error("Usage: npm run make-admin -- <email>");
  await connectDB();
  const res = await User.updateOne({ email }, { $set: { role: "admin" } });
  console.log(res.matchedCount ? `✅ ${email} is now an admin (sign out and in again)` : `❌ No user with email ${email}`);
  await disconnectDB();
}

main().catch(async (e) => {
  console.error(e.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
