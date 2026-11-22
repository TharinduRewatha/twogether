"use client";

import * as React from "react";
import { Tabs as T } from "radix-ui";
import { cn } from "@/lib/utils";

export const Tabs = T.Root;
export function TabsList({ className, ...props }: React.ComponentProps<typeof T.List>) {
  return <T.List className={cn("no-scrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-full bg-white/70 p-1 shadow-sm ring-1 ring-border", className)} {...props} />;
}
export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof T.Trigger>) {
  return (
    <T.Trigger
      className={cn(
        "whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold text-muted-foreground transition data-[state=active]:bg-love data-[state=active]:text-white data-[state=active]:shadow",
        className,
      )}
      {...props}
    />
  );
}
export const TabsContent = T.Content;
