import * as React from "react";
import { cn, initials } from "@/lib/utils";

export function Badge({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-plum ring-1 ring-inset ring-border", className)} {...props} />;
}

export function Progress({ value, className, barClassName }: { value: number; className?: string; barClassName?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={cn("h-2.5 w-full overflow-hidden rounded-full bg-muted", className)} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full bg-love transition-[width] duration-700 ease-out", barClassName)} style={{ width: `${v}%` }} />
    </div>
  );
}

export function Avatar({ name, src, size = 40, online, className }: { name?: string | null; src?: string | null; size?: number; online?: boolean; className?: string }) {
  return (
    <span className={cn("relative inline-flex shrink-0", className)} style={{ width: size, height: size }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name ?? ""} className="size-full rounded-full object-cover ring-2 ring-white" referrerPolicy="no-referrer" />
      ) : (
        <span className="flex size-full items-center justify-center rounded-full bg-gradient-to-br from-rose to-lavender font-bold text-white ring-2 ring-white" style={{ fontSize: size * 0.38 }}>
          {initials(name)}
        </span>
      )}
      {online !== undefined && (
        <span className={cn("absolute bottom-0 right-0 size-3 rounded-full ring-2 ring-white", online ? "bg-success" : "bg-gray-300")} aria-label={online ? "online" : "offline"} />
      )}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-2xl", className)} />;
}

export function EmptyState({ icon = "💌", title, children, action }: { icon?: string; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-rose/30 bg-white/50 px-6 py-10 text-center">
      <div className="text-4xl">{icon}</div>
      <h3 className="font-display text-lg font-semibold text-plum">{title}</h3>
      {children && <div className="max-w-sm text-sm text-muted-foreground">{children}</div>}
      {action}
    </div>
  );
}

export function Stars({ value, size = "text-lg" }: { value: number; size?: string }) {
  return (
    <span className={cn("tracking-tight", size)} aria-label={`${value} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={i < value ? "text-amber-400 drop-shadow-sm" : "text-gray-200"}>
          ★
        </span>
      ))}
    </span>
  );
}

export function Switch({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label?: string; id?: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", checked ? "bg-love" : "bg-gray-200")}
    >
      <span className={cn("absolute top-1 size-5 rounded-full bg-white shadow transition-all", checked ? "left-6" : "left-1")} />
    </button>
  );
}

export function SectionHeading({ eyebrow, title, subtitle, className }: { eyebrow?: string; title: React.ReactNode; subtitle?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mx-auto max-w-2xl text-center", className)}>
      {eyebrow && <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>}
      <h2 className="font-display text-3xl font-semibold text-plum sm:text-4xl">{title}</h2>
      {subtitle && <p className="mt-3 text-base text-muted-foreground sm:text-lg">{subtitle}</p>}
    </div>
  );
}
