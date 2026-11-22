"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Flag, Mic, MicOff, Pause, Phone, PhoneOff, Play, Radio, Search, Send, Users, Video, VideoOff, X } from "lucide-react";
import { toast } from "sonner";
import { useComms, type Station } from "./comms-provider";
import { useRealtime } from "@/components/providers/realtime-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/misc";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

/* ═════════════════════ Chat ═════════════════════ */
export function ChatPanel() {
  const { chatOpen, setChatOpen, messages, sendMessage, partnerTyping, notifyTyping, loadOlder, paired, partnerName, startCall, callState } = useComms();
  const { me } = useRealtime();
  const [text, setText] = useState("");
  const [hasMore, setHasMore] = useState(true);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatOpen) bottom.current?.scrollIntoView({ block: "end" });
  }, [chatOpen, messages.length, partnerTyping]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText("");
    void sendMessage(t);
  };
  const report = async (id: string) => {
    const reason = window.prompt("Why are you reporting this message?");
    if (!reason) return;
    try {
      await apiFetch("/api/reports", { body: { targetType: "message", targetId: id, reason } });
      toast.success("Thanks — our team will review it.");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <AnimatePresence>
      {chatOpen && (
        <motion.aside
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", damping: 28, stiffness: 260 }}
          className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-white bg-[#fffafc]/95 shadow-2xl backdrop-blur-xl sm:w-[380px]"
          aria-label="Chat with your partner"
        >
          <header className="flex items-center gap-2 border-b border-border px-4 py-3">
            <div className="flex-1">
              <p className="font-display text-lg font-semibold text-plum">{partnerName ?? "Chat"}</p>
              <p className="text-xs text-muted-foreground">{partnerTyping ? "typing…" : "Private to the two of you 🔒"}</p>
            </div>
            {paired && (
              <>
                <Button variant="ghost" size="icon" onClick={() => startCall(false)} disabled={callState !== "idle"} aria-label="Voice call">
                  <Phone />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => startCall(true)} disabled={callState !== "idle"} aria-label="Video call">
                  <Video />
                </Button>
              </>
            )}
            <Button variant="ghost" size="icon" onClick={() => setChatOpen(false)} aria-label="Close chat">
              <X />
            </Button>
          </header>
          {!paired ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="text-4xl">💌</div>
              <p className="font-semibold text-plum">Chat unlocks when you pair with your partner.</p>
              <Button asChild>
                <Link href="/couple" onClick={() => setChatOpen(false)}>
                  Invite my partner
                </Link>
              </Button>
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
                {hasMore && messages.length >= 40 && (
                  <button className="mx-auto block text-xs font-semibold text-primary" onClick={() => loadOlder().then(setHasMore)}>
                    Load earlier messages
                  </button>
                )}
                {!messages.length && <p className="pt-10 text-center text-sm text-muted-foreground">Say hi 👋 — messages appear instantly for your partner.</p>}
                {messages.map((m) => {
                  const mine = m.senderId === me.id;
                  const emojiOnly = /^\p{Extended_Pictographic}{1,3}$/u.test(m.text);
                  return (
                    <div key={m.clientId + m.id} className={cn("group flex", mine ? "justify-end" : "justify-start")}>
                      <div
                        className={cn(
                          "max-w-[80%] whitespace-pre-wrap break-words rounded-3xl px-4 py-2 text-[15px] shadow-sm",
                          emojiOnly ? "bg-transparent text-4xl shadow-none" : mine ? "rounded-br-lg bg-love text-white" : "rounded-bl-lg bg-white text-plum",
                          m.pending && "opacity-60",
                        )}
                      >
                        {m.text}
                        {!emojiOnly && (
                          <span className={cn("mt-0.5 block text-right text-[10px]", mine ? "text-white/70" : "text-muted-foreground")}>
                            {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            {mine && (m.readAt ? " · seen" : m.pending ? " · sending" : "")}
                          </span>
                        )}
                      </div>
                      {!mine && (
                        <button onClick={() => report(m.id)} className="ml-1 self-center opacity-0 transition group-hover:opacity-100" aria-label="Report message">
                          <Flag className="size-3.5 text-muted-foreground" />
                        </button>
                      )}
                    </div>
                  );
                })}
                {partnerTyping && (
                  <div className="flex gap-1 px-2">
                    {[0, 1, 2].map((i) => (
                      <motion.span key={i} className="size-2 rounded-full bg-lavender" animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.15 }} />
                    ))}
                  </div>
                )}
                <div ref={bottom} />
              </div>
              <div className="flex gap-1 px-4 pb-1">
                {["❤️", "😘", "🥰", "😂", "🫶", "🔥"].map((e) => (
                  <button key={e} className="rounded-full px-2 py-1 text-xl hover:bg-white" onClick={() => void sendMessage(e)} aria-label={`Send ${e}`}>
                    {e}
                  </button>
                ))}
              </div>
              <form onSubmit={submit} className="flex gap-2 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <Input
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    notifyTyping();
                  }}
                  placeholder="Write something sweet…"
                  maxLength={1000}
                  aria-label="Message"
                />
                <Button type="submit" size="icon" disabled={!text.trim()} aria-label="Send">
                  <Send />
                </Button>
              </form>
            </>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

/* ═════════════════════ Calls ═════════════════════ */
function VideoEl({ stream, muted, className }: { stream: MediaStream | null; muted?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
}

export function CallWidget() {
  const c = useComms();
  const [min, setMin] = useState(false);
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    if (c.callState !== "active") return;
    const start = Date.now();
    const t = setInterval(() => setSecs(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(t);
  }, [c.callState]);

  if (c.callState === "idle") return null;
  if (c.callState === "incoming") {
    return (
      <motion.div initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="fixed inset-x-3 top-3 z-[70] mx-auto max-w-sm rounded-3xl bg-white p-4 shadow-2xl ring-1 ring-border" role="alertdialog" aria-label="Incoming call">
        <p className="text-sm text-muted-foreground">Incoming {c.callVideo ? "video" : "voice"} call</p>
        <p className="font-display text-xl font-semibold text-plum">{c.incomingFrom} 💞</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="danger" onClick={c.declineCall}>
            <PhoneOff /> Decline
          </Button>
          <Button onClick={c.acceptCall} className="!bg-none bg-success">
            <Phone /> Accept
          </Button>
        </div>
      </motion.div>
    );
  }
  const hasRemoteVideo = Boolean(c.remoteStream?.getVideoTracks().length);
  return (
    <motion.div drag dragMomentum={false} className={cn("fixed bottom-24 right-3 z-[70] overflow-hidden rounded-3xl bg-plum text-white shadow-2xl md:bottom-6", min ? "w-56" : "w-72")}>
      <div className="relative">
        {c.callVideo && !min ? (
          <div className="relative aspect-[3/4] bg-black">
            <VideoEl stream={c.remoteStream} className="size-full object-cover" />
            {!hasRemoteVideo && <div className="absolute inset-0 flex items-center justify-center text-5xl">💞</div>}
            <VideoEl stream={c.localStream} muted className="absolute bottom-2 right-2 h-24 w-18 rounded-xl object-cover ring-2 ring-white" />
          </div>
        ) : (
          <>
            {/* audio-only: still need an element to play the remote stream */}
            <VideoEl stream={c.remoteStream} className="hidden" />
            <div className="p-4">
              <p className="text-xs text-white/70">{c.callState === "active" ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : c.callState === "outgoing" ? "Ringing…" : "Connecting…"}</p>
              <p className="font-display text-lg font-semibold">{c.partnerName ?? "Partner"}</p>
            </div>
          </>
        )}
      </div>
      <div className="flex items-center justify-center gap-2 p-3">
        <Button size="icon" variant="ghost" className="bg-white/15 text-white hover:bg-white/25" onClick={c.toggleMute} aria-label={c.muted ? "Unmute" : "Mute"}>
          {c.muted ? <MicOff /> : <Mic />}
        </Button>
        {c.callVideo && (
          <Button size="icon" variant="ghost" className="bg-white/15 text-white hover:bg-white/25" onClick={c.toggleCamera} aria-label={c.cameraOff ? "Camera on" : "Camera off"}>
            {c.cameraOff ? <VideoOff /> : <Video />}
          </Button>
        )}
        <Button size="icon" variant="danger" onClick={c.endCall} aria-label="End call">
          <PhoneOff />
        </Button>
        <button className="text-xs text-white/60 underline" onClick={() => setMin((m) => !m)}>
          {min ? "expand" : "shrink"}
        </button>
      </div>
    </motion.div>
  );
}

/* ═════════════════════ Listen together (Radio Browser) ═════════════════════ */
const MIRRORS = ["https://de1.api.radio-browser.info", "https://nl1.api.radio-browser.info", "https://at1.api.radio-browser.info"];
const PRESETS = [
  { label: "Love songs", tag: "love songs" },
  { label: "Romantic", tag: "romantic" },
  { label: "Lo-fi", tag: "lofi" },
  { label: "Jazz", tag: "jazz" },
  { label: "Acoustic", tag: "acoustic" },
  { label: "Bollywood", tag: "bollywood" },
  { label: "K-pop", tag: "kpop" },
  { label: "Classical", tag: "classical" },
];

interface RBStation {
  stationuuid: string;
  name: string;
  url_resolved: string;
  favicon: string;
  tags: string;
  country: string;
}

async function searchStations(params: Record<string, string>): Promise<Station[]> {
  const qs = new URLSearchParams({ hidebroken: "true", order: "clickcount", reverse: "true", limit: "40", ...params });
  for (const base of MIRRORS) {
    try {
      const res = await fetch(`${base}/json/stations/search?${qs}`, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) continue;
      const data = (await res.json()) as RBStation[];
      return data
        .filter((s) => s.url_resolved?.startsWith("https://"))
        .slice(0, 25)
        .map((s) => ({ id: s.stationuuid, name: s.name.trim().slice(0, 120), url: s.url_resolved, favicon: s.favicon?.startsWith("https://") ? s.favicon : null, tags: s.tags?.slice(0, 200), country: s.country?.slice(0, 60) }));
    } catch {
      /* try the next mirror */
    }
  }
  throw new Error("Radio directory unavailable");
}

export function MusicPanel({ onClose }: { onClose: () => void }) {
  const c = useComms();
  const [tag, setTag] = useState(PRESETS[0].tag);
  const [q, setQ] = useState("");
  const key = q ? `n:${q}` : `t:${tag}`;
  const [result, setResult] = useState<{ key: string; stations: Station[] | null; error: string | null }>({ key: "", stations: null, error: null });
  const stations = result.key === key ? result.stations : null;
  const error = result.key === key ? result.error : null;

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      searchStations(q ? { name: q } : { tag })
        .then((s) => !cancelled && setResult({ key, stations: s, error: null }))
        .catch((e) => !cancelled && setResult({ key, stations: null, error: (e as Error).message }));
    }, q ? 350 : 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [tag, q, key]);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="fixed bottom-24 left-3 right-3 z-50 flex max-h-[70dvh] flex-col overflow-hidden rounded-3xl border border-white bg-white/95 shadow-2xl backdrop-blur-xl sm:left-auto sm:right-4 sm:top-20 sm:bottom-auto sm:w-96 md:bottom-auto" role="dialog" aria-label="Listen together">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Radio className="size-5 text-primary" />
        <p className="flex-1 font-display text-lg font-semibold text-plum">Listen together</p>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
          <X />
        </Button>
      </div>
      {c.station && (
        <div className="flex items-center gap-3 bg-accent/60 px-4 py-3">
          <Button size="icon" onClick={c.togglePlay} aria-label={c.playing ? "Pause" : "Play"}>
            {c.playing ? <Pause /> : <Play />}
          </Button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-plum">{c.station.name}</p>
            <p className="truncate text-xs text-muted-foreground">{c.musicNeedsTap ? "Tap play to join the music" : c.musicBy ? `Picked by ${c.musicBy}` : c.station.country}</p>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={() => c.playStation(null)} aria-label="Stop">
            <X />
          </Button>
        </div>
      )}
      {c.paired && (
        <label className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
          <span className="flex items-center gap-2 font-semibold text-plum">
            <Users className="size-4" /> Sync with {c.partnerName ?? "partner"}
          </span>
          <Switch checked={c.together} onChange={c.setTogether} label="Sync music with partner" />
        </label>
      )}
      <div className="space-y-2 px-4 pb-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search stations…" className="h-10 pl-9" aria-label="Search stations" />
        </div>
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          {PRESETS.map((p) => (
            <button key={p.tag} onClick={() => (setQ(""), setTag(p.tag))} className={cn("shrink-0 rounded-full px-3 py-1 text-xs font-semibold", tag === p.tag && !q ? "bg-love text-white" : "bg-muted text-plum")}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <ul className="flex-1 overflow-y-auto px-2 pb-3">
        {error && <li className="p-4 text-center text-sm text-muted-foreground">{error}</li>}
        {!stations && !error && <li className="p-4 text-center text-sm text-muted-foreground">Tuning in…</li>}
        {stations?.length === 0 && <li className="p-4 text-center text-sm text-muted-foreground">No stations found.</li>}
        {stations?.map((s) => (
          <li key={s.id}>
            <button onClick={() => c.playStation(s)} className={cn("flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-muted", c.station?.id === s.id && "bg-accent")}>
              {s.favicon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.favicon} alt="" className="size-9 rounded-xl object-cover" loading="lazy" onError={(e) => ((e.target as HTMLImageElement).style.visibility = "hidden")} />
              ) : (
                <span className="flex size-9 items-center justify-center rounded-xl bg-secondary">🎵</span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-plum">{s.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{[s.country, s.tags?.split(",").slice(0, 3).join(", ")].filter(Boolean).join(" · ")}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="border-t border-border px-4 py-2 text-[10px] text-muted-foreground">Stations from the free, open-source Radio Browser directory.</p>
    </motion.div>
  );
}
