"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const links = [
  { href: "/admin", label: "Overview & games" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/reports", label: "Reports" },
];

export function AdminNav() {
  const p = usePathname();
  return (
    <nav className="no-scrollbar mb-6 flex gap-2 overflow-x-auto" aria-label="Admin">
      {links.map((l) => (
        <Link key={l.href} href={l.href} className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold", (l.href === "/admin" ? p === "/admin" || p.startsWith("/admin/games") : p.startsWith(l.href)) ? "bg-plum text-white" : "bg-white/80 text-plum")}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
