"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { useRealtime } from "@/components/providers/realtime-provider";
import { apiFetch } from "@/lib/api-client";
import { cn, timeAgo } from "@/lib/utils";

interface N {
  id: string;
  title: string;
  body: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}

export function NotificationsClient() {
  const [items, setItems] = useState<N[] | null>(null);
  const { refreshUnread, socket } = useRealtime();
  const load = useCallback(() => {
    apiFetch<{ notifications: N[] }>("/api/notifications")
      .then((d) => setItems(d.notifications))
      .catch(() => setItems([]));
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    socket?.on("notification:new", load);
    return () => void socket?.off("notification:new", load);
  }, [socket, load]);
  if (!items) return <Skeleton className="h-64" />;
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button size="sm" variant="outline" onClick={() => apiFetch("/api/notifications", { method: "PATCH", body: {} }).then(() => (load(), refreshUnread()))}>
          Mark all as read
        </Button>
      </div>
      {items.length === 0 ? (
        <EmptyState icon="🔔" title="No notifications">Partner activity, challenges and achievements will show up here.</EmptyState>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id} className={cn("flex items-start gap-3 rounded-2xl p-4 shadow-sm", n.read ? "bg-white/70" : "bg-white ring-1 ring-rose/40")}>
              {!n.read && <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" />}
              <div className="min-w-0 flex-1">
                {n.link ? (
                  <Link href={n.link} onClick={() => apiFetch(`/api/notifications/${n.id}`, { method: "PATCH", body: {} }).then(refreshUnread)} className="font-semibold text-plum hover:text-primary">
                    {n.title}
                  </Link>
                ) : (
                  <p className="font-semibold text-plum">{n.title}</p>
                )}
                {n.body && <p className="text-sm text-muted-foreground">{n.body}</p>}
                <p className="mt-1 text-xs text-muted-foreground">{timeAgo(n.createdAt)}</p>
              </div>
              <Button size="icon-sm" variant="ghost" aria-label="Delete notification" onClick={() => apiFetch(`/api/notifications/${n.id}`, { method: "DELETE" }).then(() => (load(), refreshUnread()))}>
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
