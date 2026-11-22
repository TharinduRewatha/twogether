"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { signOut } from "next-auth/react";
import { AnimatePresence } from "framer-motion";
import {
  Bell,
  Gamepad2,
  Heart,
  Home,
  Image as ImageIcon,
  LogOut,
  MessageCircleHeart,
  Music2,
  Phone,
  Settings,
  Shield,
  Swords,
  Trophy,
  Award,
} from "lucide-react";
import { Logo } from "./logo";
import { useRealtime } from "@/components/providers/realtime-provider";
import { useComms } from "@/components/comms/comms-provider";
import { CallWidget, ChatPanel, MusicPanel } from "@/components/comms/comms-ui";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown";
import { apiFetch } from "@/lib/api-client";
import { cn, timeAgo } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/games", label: "Games", icon: Gamepad2 },
  { href: "/challenges", label: "Challenges", icon: Swords },
  { href: "/memories", label: "Our Memories", icon: ImageIcon },
  { href: "/achievements", label: "Achievements", icon: Award },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/couple", label: "Couple", icon: Heart },
  { href: "/settings", label: "Settings", icon: Settings },
];

interface Props {
  user: { id: string; name: string; image?: string | null; role: string };
  partner: { id: string; name: string; avatar: string | null } | null;
  children: React.ReactNode;
}

function PartnerPill({ partner }: { partner: Props["partner"] }) {
  const { partner: presence } = useRealtime();
  if (!partner)
    return (
      <Link href="/couple" className="hidden items-center gap-2 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-primary sm:flex">
        <Heart className="size-3.5" /> Invite your partner
      </Link>
    );
  const online = Boolean(presence?.online);
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-full bg-white/80 py-1 pl-1 pr-3 shadow-sm">
      <Avatar name={partner.name} src={partner.avatar} size={28} online={online} />
      <div className="min-w-0 leading-tight">
        <p className="truncate text-xs font-bold text-plum">{partner.name}</p>
        <p className="max-w-36 truncate text-[10px] text-muted-foreground">{online ? (presence?.activity?.label ? `Playing ${presence.activity.label}` : "Online now") : "Offline"}</p>
      </div>
      {online && presence?.activity?.sessionId && (
        <Link href={`/play/${presence.activity.sessionId}`} className="hidden rounded-full bg-love px-2 py-0.5 text-[10px] font-bold text-white sm:inline" title="Join if it's a shared game">
          Join
        </Link>
      )}
    </div>
  );
}

function NotificationBell() {
  const { unread, refreshUnread } = useRealtime();
  const [items, setItems] = useState<Array<{ id: string; title: string; body: string; link: string | null; read: boolean; createdAt: string }>>([]);
  const router = useRouter();
  const load = () =>
    apiFetch<{ notifications: typeof items }>("/api/notifications")
      .then((d) => setItems(d.notifications.slice(0, 8)))
      .catch(() => {});
  return (
    <DropdownMenu onOpenChange={(o) => o && load()}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}>
          <Bell />
          {unread > 0 && <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-80">
        <div className="flex items-center justify-between px-3 py-2">
          <span className="text-sm font-bold text-plum">Notifications</span>
          <button
            className="text-xs font-semibold text-primary"
            onClick={() =>
              apiFetch("/api/notifications", { method: "PATCH", body: {} }).then(() => {
                refreshUnread();
                load();
              })
            }
          >
            Mark all read
          </button>
        </div>
        {items.length === 0 && <DropdownMenuLabel>You&apos;re all caught up 💫</DropdownMenuLabel>}
        {items.map((n) => (
          <DropdownMenuItem
            key={n.id}
            className={cn("flex-col items-start gap-0.5", !n.read && "bg-accent/50")}
            onSelect={() => {
              apiFetch(`/api/notifications/${n.id}`, { method: "PATCH", body: {} }).then(refreshUnread).catch(() => {});
              if (n.link) router.push(n.link);
            }}
          >
            <span className="text-sm font-semibold">{n.title}</span>
            {n.body && <span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span>}
            <span className="text-[10px] text-muted-foreground">{timeAgo(n.createdAt)}</span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => router.push("/notifications")} className="justify-center font-semibold text-primary">
          See all
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ user, partner, children }: Props) {
  const pathname = usePathname();
  const params = useSearchParams();
  const comms = useComms();
  const [musicOpen, setMusicOpen] = useState(false);
  const isPlay = pathname.startsWith("/play/");
  const nav = user.role === "admin" ? [...NAV, { href: "/admin", label: "Admin", icon: Shield }] : NAV;

  useEffect(() => {
    if (params.get("chat") === "1") comms.setChatOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const active = (href: string) => pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));

  return (
    <div className="min-h-dvh md:pl-64">
      {/* desktop sidebar */}
      <aside className="glass fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-white/70 p-4 md:flex">
        <Logo href="/dashboard" className="px-2 py-2" />
        <nav className="mt-6 flex-1 space-y-1" aria-label="App">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cn("flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold text-plum/75 transition hover:bg-white hover:text-plum", active(n.href) && "bg-white text-plum shadow-sm")}
            >
              <n.icon className={cn("size-[18px]", active(n.href) && "text-primary")} /> {n.label}
            </Link>
          ))}
        </nav>
        <div className="rounded-3xl bg-gradient-to-br from-[#fde1ec] to-[#ece3ff] p-4 text-sm">
          <p className="font-semibold text-plum">Better together 💞</p>
          <p className="mt-1 text-xs text-muted-foreground">Chat, call and listen to music while you play.</p>
        </div>
      </aside>

      {/* top bar */}
      {!isPlay && (
        <header className="glass sticky top-0 z-30 border-b border-white/70">
          <div className="flex h-16 items-center gap-2 px-3 sm:px-6">
            <Logo href="/dashboard" className="md:hidden [&>span]:hidden sm:[&>span]:inline" />
            <div className="min-w-0 flex-1">
              <PartnerPill partner={partner} />
            </div>
            <Button variant="ghost" size="icon" onClick={() => setMusicOpen((o) => !o)} aria-label="Listen together" className={cn(comms.playing && "text-primary")}>
              <Music2 className={cn(comms.playing && "animate-[var(--animate-heartbeat)]")} />
            </Button>
            {partner && (
              <Button variant="ghost" size="icon" onClick={() => comms.startCall(false)} disabled={comms.callState !== "idle"} aria-label="Call your partner" className="hidden sm:inline-flex">
                <Phone />
              </Button>
            )}
            <Button variant="ghost" size="icon" className="relative hidden md:inline-flex" onClick={() => comms.setChatOpen(!comms.chatOpen)} aria-label="Chat">
              <MessageCircleHeart />
              {comms.unreadChat > 0 && <span className="absolute right-1 top-1 size-2.5 rounded-full bg-primary" />}
            </Button>
            <NotificationBell />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="rounded-full" aria-label="Account menu">
                  <Avatar name={user.name} src={user.image} size={36} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuLabel>Signed in as {user.name}</DropdownMenuLabel>
                <DropdownMenuItem asChild>
                  <Link href="/settings">
                    <Settings className="size-4" /> Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="md:hidden">
                  <Link href="/leaderboard">
                    <Trophy className="size-4" /> Leaderboard
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="md:hidden">
                  <Link href="/achievements">
                    <Award className="size-4" /> Achievements
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="md:hidden">
                  <Link href="/couple">
                    <Heart className="size-4" /> Couple
                  </Link>
                </DropdownMenuItem>
                {user.role === "admin" && (
                  <DropdownMenuItem asChild>
                    <Link href="/admin">
                      <Shield className="size-4" /> Admin
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => signOut({ callbackUrl: "/" })}>
                  <LogOut className="size-4" /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
      )}

      <main id="main" className={cn("pb-28 md:pb-10", !isPlay && "px-3 pt-5 sm:px-6 md:px-8")}>
        {children}
      </main>

      {/* mobile bottom nav */}
      <nav className="glass fixed inset-x-0 bottom-0 z-40 border-t border-white/70 pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Mobile">
        <div className="grid grid-cols-5">
          {[NAV[0], NAV[1], NAV[2], NAV[3]].map((n) => (
            <Link key={n.href} href={n.href} className={cn("flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold", active(n.href) ? "text-primary" : "text-plum/60")}>
              <n.icon className="size-5" />
              {n.label === "Our Memories" ? "Memories" : n.label}
            </Link>
          ))}
          <button onClick={() => comms.setChatOpen(true)} className="relative flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold text-plum/60">
            <MessageCircleHeart className="size-5" />
            Chat
            {comms.unreadChat > 0 && <span className="absolute right-5 top-1.5 min-w-4 rounded-full bg-primary px-1 text-[9px] text-white">{comms.unreadChat}</span>}
          </button>
        </div>
      </nav>
      {isPlay && (
        <div className="fixed bottom-20 right-3 z-40 flex flex-col gap-2 md:bottom-6">
          <Button size="icon" variant="outline" className="relative shadow-lg" onClick={() => comms.setChatOpen(true)} aria-label="Open chat">
            <MessageCircleHeart />
            {comms.unreadChat > 0 && <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-primary" />}
          </Button>
          <Button size="icon" variant="outline" className="shadow-lg" onClick={() => setMusicOpen((o) => !o)} aria-label="Music">
            <Music2 className={cn(comms.playing && "text-primary")} />
          </Button>
          {partner && (
            <Button size="icon" variant="outline" className="shadow-lg" onClick={() => comms.startCall(false)} disabled={comms.callState !== "idle"} aria-label="Call partner">
              <Phone />
            </Button>
          )}
        </div>
      )}

      <ChatPanel />
      <CallWidget />
      <AnimatePresence>{musicOpen && <MusicPanel onClose={() => setMusicOpen(false)} />}</AnimatePresence>
    </div>
  );
}


