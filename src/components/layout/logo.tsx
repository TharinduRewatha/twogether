import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-9", className)} aria-hidden>
      <defs>
        <linearGradient id="lg-logo" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#f08fb8" />
          <stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#lg-logo)" />
      <path d="M14.5 13.5c-2.6 0-4.5 2-4.5 4.6 0 4.8 6.2 8.6 8.6 10.2.5.3 1 .3 1.5 0" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M25.5 13.5c2.6 0 4.5 2 4.5 4.6 0 4.8-6.2 8.6-8.6 10.2" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".85" />
      <path d="M14.5 13.5c2.2 0 4 1.2 5.5 3.2 1.5-2 3.3-3.2 5.5-3.2" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5", className)} aria-label="Twogether home">
      <LogoMark />
      <span className="font-display text-xl font-semibold tracking-tight text-plum">Twogether</span>
    </Link>
  );
}
