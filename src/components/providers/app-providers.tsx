"use client";

import { SessionProvider } from "next-auth/react";
import { Toaster } from "sonner";
import { MotionConfig } from "framer-motion";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider refetchOnWindowFocus={false}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
      <Toaster
        position="top-center"
        toastOptions={{ className: "!rounded-2xl !border-white !bg-white/95 !text-plum !shadow-xl", duration: 3500 }}
      />
    </SessionProvider>
  );
}
