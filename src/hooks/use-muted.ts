"use client";
import { useSyncExternalStore } from "react";
import { isMuted, setMuted } from "@/lib/sfx";

function subscribe(cb: () => void) {
  window.addEventListener("twogether:mute", cb);
  return () => window.removeEventListener("twogether:mute", cb);
}

export function useMuted() {
  const muted = useSyncExternalStore(subscribe, isMuted, () => false);
  return [muted, (m: boolean) => setMuted(m)] as const;
}
