import type { Metadata } from "next";
import { requirePageUser } from "@/lib/session";
import { NotificationsClient } from "@/components/app/notifications-client";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  await requirePageUser("/notifications");
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 font-display text-3xl font-semibold text-plum">Notifications</h1>
      <NotificationsClient />
    </div>
  );
}
