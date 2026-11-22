import type { Metadata } from "next";
import { requirePageUser } from "@/lib/session";
import { connectDB } from "@/lib/db";
import { User } from "@/models";
import { SettingsClient } from "@/components/app/settings-client";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requirePageUser("/settings");
  await connectDB();
  const u = await User.findById(user.id).select("username email avatar provider emailVerified preferences").lean();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 font-display text-3xl font-semibold text-plum">Settings</h1>
      <SettingsClient
        account={{
          username: u?.username ?? "",
          email: u?.email ?? "",
          avatar: u?.avatar ?? null,
          provider: u?.provider ?? "credentials",
          emailVerified: u?.emailVerified ? new Date(u.emailVerified).toISOString() : null,
          preferences: {
            sound: u?.preferences?.sound ?? true,
            reducedMotion: u?.preferences?.reducedMotion ?? false,
            showOnLeaderboard: u?.preferences?.showOnLeaderboard ?? true,
            emailNotifications: u?.preferences?.emailNotifications ?? false,
          },
        }}
      />
    </div>
  );
}
