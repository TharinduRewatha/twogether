"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { play } from "@/lib/sfx";

export interface PartnerPresence {
  userId: string;
  online: boolean;
  activity: { gameSlug?: string; sessionId?: string; label?: string } | null;
}

interface RealtimeCtx {
  socket: Socket | null;
  connected: boolean;
  partner: PartnerPresence | null;
  unread: number;
  refreshUnread: () => void;
  setActivity: (a: PartnerPresence["activity"]) => void;
  me: { id: string; name: string };
}

const Ctx = createContext<RealtimeCtx | null>(null);

export function useRealtime() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useRealtime must be used inside RealtimeProvider");
  return c;
}

/** Optional version for components that may render outside the app shell (e.g. guest previews). */
export function useRealtimeOptional() {
  return useContext(Ctx);
}

export function RealtimeProvider({ me, children }: { me: { id: string; name: string }; children: React.ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [partner, setPartner] = useState<PartnerPresence | null>(null);
  const [unread, setUnread] = useState(0);
  const router = useRouter();
  const activityRef = useRef<PartnerPresence["activity"]>(null);

  const refreshUnread = useCallback(() => {
    apiFetch<{ unread: number }>("/api/notifications?unread=1")
      .then((d) => setUnread(d.unread))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL || undefined;
    const s = io(url as string, {
      path: "/socket.io",
      transports: ["websocket", "polling"],
      withCredentials: true,
      // a fresh short-lived token on every (re)connect
      auth: (cb) => {
        apiFetch<{ token: string }>("/api/realtime/token")
          .then((d) => cb({ token: d.token }))
          .catch(() => cb({}));
      },
      reconnectionDelay: 800,
      reconnectionDelayMax: 8000,
    });
    // the socket's lifetime is tied to this effect (external system subscription)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSocket(s);

    const sync = () => {
      s.timeout(8000)
        .emitWithAck("presence:sync", {})
        .then((res: { ok: boolean; partner: PartnerPresence | null }) => res?.ok && setPartner(res.partner))
        .catch(() => {});
      if (activityRef.current) s.emit("presence:activity", activityRef.current, () => {});
    };
    s.on("connect", () => {
      setConnected(true);
      sync();
    });
    s.on("disconnect", () => setConnected(false));
    s.on("connect_error", () => setConnected(false));
    s.on("presence:update", (p: PartnerPresence) => {
      if (p.userId === me.id) return;
      setPartner((prev) => {
        if (prev && prev.online !== p.online && p.online) toast(`💞 Your partner just came online`);
        return { ...p };
      });
    });
    s.on("couple:updated", () => {
      s.emit("couple:refresh");
      sync();
      router.refresh();
    });
    s.on("notification:new", (n: { title: string; body?: string; link?: string | null; type: string }) => {
      setUnread((u) => u + 1);
      play("notify");
      // the chat panel shows its own messages; skip duplicate toasts for chat
      if (n.type === "system" && n.title.startsWith("💬")) return;
      toast(n.title, {
        description: n.body,
        action: n.link ? { label: "Open", onClick: () => router.push(n.link!) } : undefined,
      });
    });
    refreshUnread();
    return () => {
      s.removeAllListeners();
      s.disconnect();
    };
  }, [me.id, refreshUnread, router]);

  const setActivity = useCallback(
    (a: PartnerPresence["activity"]) => {
      activityRef.current = a;
      socket?.emit("presence:activity", a, () => {});
    },
    [socket],
  );

  const value = useMemo(() => ({ socket, connected, partner, unread, refreshUnread, setActivity, me }), [socket, connected, partner, unread, refreshUnread, setActivity, me]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
