"use client";
import { useEffect, useState } from "react";

/**
 * Estimated *server* time in ms, ticking while `active`. The offset between the
 * client clock and the server is measured when a new `serverNow` arrives.
 */
export function useServerClock(serverNow: string, active: boolean, intervalMs = 500) {
  const [clock, setClock] = useState<number | null>(null);
  useEffect(() => {
    const offset = Date.now() - new Date(serverNow).getTime();
    const tick = () => setClock(Date.now() - offset);
    const first = setTimeout(tick, 0);
    const t = active ? setInterval(tick, intervalMs) : undefined;
    return () => {
      clearTimeout(first);
      if (t) clearInterval(t);
    };
  }, [serverNow, active, intervalMs]);
  return clock ?? new Date(serverNow).getTime();
}
