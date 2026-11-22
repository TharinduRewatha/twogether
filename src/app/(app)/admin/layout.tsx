import type { Metadata } from "next";
import { requirePageAdmin } from "@/lib/session";
import { AdminNav } from "@/components/admin/admin-nav";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requirePageAdmin();
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="font-display text-3xl font-semibold text-plum">Admin</h1>
      <p className="mb-4 mt-1 text-muted-foreground">Manage games, levels, content and players — changes go live without redeploying.</p>
      <AdminNav />
      {children}
    </div>
  );
}
