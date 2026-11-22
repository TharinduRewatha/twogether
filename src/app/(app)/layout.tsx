import { Suspense } from "react";
import type { Metadata } from "next";
import { requirePageUser } from "@/lib/session";
import { RealtimeProvider } from "@/components/providers/realtime-provider";
import { CommsProvider } from "@/components/comms/comms-provider";
import { AppShell } from "@/components/layout/app-shell";
import { getActivePair } from "@/server/services/couples";
import { publicUser } from "@/server/services/stats";

// private, per-user pages are never indexed
export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  const pair = await getActivePair(user.id);
  const partner = pair ? await publicUser(pair.partnerId) : null;
  const partnerInfo = partner ? { id: partner.id, name: partner.name, avatar: partner.avatar } : null;
  return (
    <RealtimeProvider me={{ id: user.id, name: user.name }}>
      <CommsProvider paired={Boolean(partner)} partnerName={partner?.name ?? null}>
        <Suspense>
          <AppShell user={{ id: user.id, name: user.name, image: user.image, role: user.role }} partner={partnerInfo}>
            {children}
          </AppShell>
        </Suspense>
      </CommsProvider>
    </RealtimeProvider>
  );
}
