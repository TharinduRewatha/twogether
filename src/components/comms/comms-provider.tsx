"use client";
/**
 * Couple communication layer: chat, WebRTC voice/video calls and "listen
 * together" radio — all coordinated over the same Socket.IO connection.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useRealtime } from "@/components/providers/realtime-provider";
import { apiFetch, uid } from "@/lib/api-client";
import { play } from "@/lib/sfx";

/* ───────── types ───────── */
export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  clientId: string;
  createdAt: string;
  readAt: string | null;
  pending?: boolean;
}
export interface Station {
  id: string;
  name: string;
  url: string;
  favicon?: string | null;
  tags?: string | null;
  country?: string | null;
}
type CallState = "idle" | "outgoing" | "incoming" | "connecting" | "active";

interface CommsCtx {
  paired: boolean;
  partnerName: string | null;
  // chat
  chatOpen: boolean;
  setChatOpen: (o: boolean) => void;
  messages: ChatMessage[];
  unreadChat: number;
  partnerTyping: boolean;
  sendMessage: (text: string) => Promise<void>;
  loadOlder: () => Promise<boolean>;
  notifyTyping: () => void;
  // calls
  callState: CallState;
  callVideo: boolean;
  incomingFrom: string | null;
  startCall: (video: boolean) => Promise<void>;
  acceptCall: () => Promise<void>;
  declineCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  toggleCamera: () => void;
  muted: boolean;
  cameraOff: boolean;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  // music
  station: Station | null;
  playing: boolean;
  together: boolean;
  setTogether: (t: boolean) => void;
  playStation: (s: Station | null) => void;
  togglePlay: () => void;
  musicNeedsTap: boolean;
  musicBy: string | null;
}

const Ctx = createContext<CommsCtx | null>(null);
export function useComms() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useComms must be used inside CommsProvider");
  return c;
}

function iceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
  if (process.env.NEXT_PUBLIC_TURN_URL) {
    servers.push({ urls: process.env.NEXT_PUBLIC_TURN_URL, username: process.env.NEXT_PUBLIC_TURN_USERNAME, credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL });
  }
  return servers;
}

export function CommsProvider({ paired, partnerName, children }: { paired: boolean; partnerName: string | null; children: React.ReactNode }) {
  const { socket, me } = useRealtime();

  /* ───────── chat ───────── */
  const [chatOpen, setChatOpenState] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unreadChat, setUnreadChat] = useState(0);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const chatOpenRef = useRef(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSent = useRef(0);

  const loadChat = useCallback(async () => {
    if (!paired) return;
    const d = await apiFetch<{ messages: ChatMessage[]; unread: number }>("/api/chat");
    setMessages(d.messages);
    setUnreadChat(d.unread);
  }, [paired]);

  useEffect(() => {
    // initial history fetch (state is set asynchronously when the request resolves)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadChat().catch(() => {});
  }, [loadChat]);

  const markRead = useCallback(() => {
    setUnreadChat(0);
    if (socket?.connected) socket.emit("chat:read", {}, () => {});
    else void apiFetch("/api/chat/read", { method: "POST", body: {} }).catch(() => {});
  }, [socket]);

  const setChatOpen = useCallback(
    (o: boolean) => {
      chatOpenRef.current = o;
      setChatOpenState(o);
      if (o) markRead();
    },
    [markRead],
  );

  const sendMessage = useCallback(
    async (text: string) => {
      const clientId = uid();
      const optimistic: ChatMessage = { id: clientId, senderId: me.id, text, clientId, createdAt: new Date().toISOString(), readAt: null, pending: true };
      setMessages((m) => [...m, optimistic]);
      try {
        let msg: ChatMessage;
        if (socket?.connected) {
          const res = (await socket.timeout(8000).emitWithAck("chat:send", { text, clientId })) as { ok: boolean; message: ChatMessage; error?: string };
          if (!res.ok) throw new Error(res.error);
          msg = res.message;
        } else {
          msg = (await apiFetch<{ message: ChatMessage }>("/api/chat", { body: { text, clientId } })).message;
        }
        setMessages((m) => {
          const without = m.filter((x) => x.clientId !== clientId);
          return without.some((x) => x.id === msg.id) ? without : [...without, msg];
        });
      } catch (e) {
        setMessages((m) => m.filter((x) => x.clientId !== clientId));
        toast.error((e as Error).message || "Message not sent");
      }
    },
    [socket, me.id],
  );

  const loadOlder = useCallback(async () => {
    const first = messages.find((m) => !m.pending);
    if (!first) return false;
    const d = await apiFetch<{ messages: ChatMessage[] }>(`/api/chat?before=${first.id}`);
    setMessages((m) => [...d.messages, ...m]);
    return d.messages.length > 0;
  }, [messages]);

  const notifyTyping = useCallback(() => {
    if (Date.now() - lastTypingSent.current < 2500) return;
    lastTypingSent.current = Date.now();
    socket?.emit("chat:typing", { typing: true });
  }, [socket]);

  /* ───────── calls (WebRTC) ───────── */
  const [callState, setCallState] = useState<CallState>("idle");
  const [callVideo, setCallVideo] = useState(false);
  const [incomingFrom, setIncomingFrom] = useState<string | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const pc = useRef<RTCPeerConnection | null>(null);
  const callId = useRef<string | null>(null);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const localRef = useRef<MediaStream | null>(null);
  const ringTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cleanupCall = useCallback(() => {
    pc.current?.close();
    pc.current = null;
    localRef.current?.getTracks().forEach((t) => t.stop());
    localRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    setCallState("idle");
    setIncomingFrom(null);
    setMuted(false);
    setCameraOff(false);
    callId.current = null;
    pendingIce.current = [];
    if (ringTimer.current) clearTimeout(ringTimer.current);
  }, []);

  const getMedia = useCallback(async (video: boolean) => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: video ? { facingMode: "user", width: { ideal: 640 } } : false });
    localRef.current = stream;
    setLocalStream(stream);
    return stream;
  }, []);

  const createPeer = useCallback(
    (stream: MediaStream) => {
      const peer = new RTCPeerConnection({ iceServers: iceServers() });
      stream.getTracks().forEach((t) => peer.addTrack(t, stream));
      const remote = new MediaStream();
      setRemoteStream(remote);
      peer.ontrack = (ev) => {
        ev.streams[0]?.getTracks().forEach((t) => remote.addTrack(t));
        setRemoteStream(new MediaStream(remote.getTracks()));
      };
      peer.onicecandidate = (ev) => {
        if (ev.candidate && callId.current) socket?.emit("call:signal", { callId: callId.current, data: { candidate: ev.candidate.toJSON() } }, () => {});
      };
      peer.onconnectionstatechange = () => {
        if (peer.connectionState === "connected") setCallState("active");
        if (["failed", "closed"].includes(peer.connectionState)) {
          toast.error("Call disconnected");
          cleanupCall();
        }
      };
      pc.current = peer;
      return peer;
    },
    [socket, cleanupCall],
  );

  const startCall = useCallback(
    async (video: boolean) => {
      if (!socket?.connected) return void toast.error("You're offline right now");
      if (callState !== "idle") return;
      try {
        const id = uid();
        callId.current = id;
        setCallVideo(video);
        setCallState("outgoing");
        await getMedia(video);
        const res = (await socket.timeout(8000).emitWithAck("call:invite", { callId: id, video })) as { ok: boolean; error?: string };
        if (!res.ok) {
          toast.error(res.error ?? "Couldn't reach your partner");
          cleanupCall();
          return;
        }
        ringTimer.current = setTimeout(() => {
          if (callId.current === id) {
            socket.emit("call:end", { callId: id }, () => {});
            toast("No answer — try again in a bit 💌");
            cleanupCall();
          }
        }, 35_000);
      } catch (e) {
        toast.error((e as Error).name === "NotAllowedError" ? "Please allow microphone access to call" : "Couldn't start the call");
        cleanupCall();
      }
    },
    [socket, callState, getMedia, cleanupCall],
  );

  const acceptCall = useCallback(async () => {
    if (!socket || !callId.current) return;
    try {
      setCallState("connecting");
      const stream = await getMedia(callVideo);
      createPeer(stream);
      socket.emit("call:accept", { callId: callId.current, video: callVideo }, () => {});
    } catch {
      toast.error("Please allow microphone access to answer");
      socket.emit("call:decline", { callId: callId.current }, () => {});
      cleanupCall();
    }
  }, [socket, callVideo, getMedia, createPeer, cleanupCall]);

  const declineCall = useCallback(() => {
    if (callId.current) socket?.emit("call:decline", { callId: callId.current }, () => {});
    cleanupCall();
  }, [socket, cleanupCall]);

  const endCall = useCallback(() => {
    if (callId.current) socket?.emit("call:end", { callId: callId.current }, () => {});
    cleanupCall();
  }, [socket, cleanupCall]);

  const toggleMute = useCallback(() => {
    const t = localRef.current?.getAudioTracks()[0];
    if (t) {
      t.enabled = !t.enabled;
      setMuted(!t.enabled);
    }
  }, []);
  const toggleCamera = useCallback(() => {
    const t = localRef.current?.getVideoTracks()[0];
    if (t) {
      t.enabled = !t.enabled;
      setCameraOff(!t.enabled);
    }
  }, []);

  /* ───────── music (Radio Browser) ───────── */
  const audio = useRef<HTMLAudioElement | null>(null);
  const [station, setStation] = useState<Station | null>(null);
  const [playing, setPlaying] = useState(false);
  const [together, setTogetherState] = useState(true);
  const [musicNeedsTap, setMusicNeedsTap] = useState(false);
  const [musicBy, setMusicBy] = useState<string | null>(null);
  const togetherRef = useRef(true);

  useEffect(() => {
    const a = new Audio();
    a.preload = "none";
    a.onplay = () => setPlaying(true);
    a.onpause = () => setPlaying(false);
    a.onerror = () => {
      if (a.src) toast.error("This station isn't responding — try another one");
      setPlaying(false);
    };
    audio.current = a;
    return () => {
      a.pause();
      a.src = "";
    };
  }, []);

  const startAudio = useCallback(async (s: Station | null, shouldPlay: boolean) => {
    const a = audio.current;
    if (!a) return;
    if (!s) {
      a.pause();
      a.removeAttribute("src");
      setStation(null);
      return;
    }
    if (a.src !== s.url) a.src = s.url;
    setStation(s);
    if (!shouldPlay) return a.pause();
    try {
      await a.play();
      setMusicNeedsTap(false);
    } catch {
      setMusicNeedsTap(true); // autoplay blocked until the user taps
    }
  }, []);

  const broadcastMusic = useCallback(
    (s: Station | null, isPlaying: boolean) => {
      if (togetherRef.current && paired) socket?.emit("music:set", { station: s, playing: isPlaying }, () => {});
    },
    [socket, paired],
  );

  const playStation = useCallback(
    (s: Station | null) => {
      setMusicBy(null);
      void startAudio(s, Boolean(s));
      broadcastMusic(s, Boolean(s));
    },
    [startAudio, broadcastMusic],
  );

  const togglePlay = useCallback(() => {
    const a = audio.current;
    if (!a || !station) return;
    const next = a.paused;
    if (next) void a.play().then(() => setMusicNeedsTap(false)).catch(() => setMusicNeedsTap(true));
    else a.pause();
    broadcastMusic(station, next);
  }, [station, broadcastMusic]);

  const setTogether = useCallback((t: boolean) => {
    togetherRef.current = t;
    setTogetherState(t);
  }, []);

  /* ───────── socket wiring ───────── */
  useEffect(() => {
    if (!socket) return;
    const onMessage = (m: ChatMessage) => {
      setMessages((prev) => (prev.some((x) => x.id === m.id || (x.clientId === m.clientId && !x.pending)) ? prev : [...prev.filter((x) => x.clientId !== m.clientId), m]));
      if (m.senderId !== me.id) {
        setPartnerTyping(false);
        if (chatOpenRef.current) markRead();
        else {
          setUnreadChat((u) => u + 1);
          play("message");
          toast(`💬 ${partnerName ?? "Your partner"}: ${m.text.slice(0, 80)}`, { action: { label: "Reply", onClick: () => setChatOpen(true) } });
        }
      }
    };
    const onTyping = (p: { typing: boolean }) => {
      setPartnerTyping(p.typing);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setPartnerTyping(false), 4000);
    };
    const onRead = () => setMessages((prev) => prev.map((m) => (m.senderId === me.id && !m.readAt ? { ...m, readAt: new Date().toISOString() } : m)));

    const onInvite = (p: { callId: string; video?: boolean; fromName: string }) => {
      if (callId.current) {
        socket.emit("call:decline", { callId: p.callId }, () => {});
        return;
      }
      callId.current = p.callId;
      setCallVideo(Boolean(p.video));
      setIncomingFrom(p.fromName);
      setCallState("incoming");
      play("notify");
      ringTimer.current = setTimeout(() => callId.current === p.callId && cleanupCall(), 35_000);
    };
    const onAccept = async (p: { callId: string }) => {
      if (p.callId !== callId.current || !localRef.current) return;
      if (ringTimer.current) clearTimeout(ringTimer.current);
      setCallState("connecting");
      const peer = createPeer(localRef.current);
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      socket.emit("call:signal", { callId: p.callId, data: { sdp: peer.localDescription?.toJSON() } }, () => {});
    };
    const onDecline = (p: { callId: string }) => {
      if (p.callId !== callId.current) return;
      toast(`${partnerName ?? "Your partner"} can't talk right now`);
      cleanupCall();
    };
    const onEnd = (p: { callId: string }) => {
      if (p.callId !== "*" && p.callId !== callId.current) return;
      if (callId.current) toast("Call ended");
      cleanupCall();
    };
    const onSignal = async (p: { callId: string; data: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit } }) => {
      if (p.callId !== callId.current || !pc.current) return;
      const peer = pc.current;
      try {
        if (p.data.sdp) {
          await peer.setRemoteDescription(p.data.sdp);
          for (const c of pendingIce.current.splice(0)) await peer.addIceCandidate(c);
          if (p.data.sdp.type === "offer") {
            const answer = await peer.createAnswer();
            await peer.setLocalDescription(answer);
            socket.emit("call:signal", { callId: p.callId, data: { sdp: peer.localDescription?.toJSON() } }, () => {});
          }
        } else if (p.data.candidate) {
          if (peer.remoteDescription) await peer.addIceCandidate(p.data.candidate);
          else pendingIce.current.push(p.data.candidate);
        }
      } catch (e) {
        console.error("[call] signaling error", e);
      }
    };

    const onMusic = (s: { station: Station | null; playing: boolean; byName: string }) => {
      if (!togetherRef.current) return;
      setMusicBy(s.byName);
      void startAudio(s.station, s.playing);
      if (s.station && s.playing) toast(`🎵 ${s.byName} is playing ${s.station.name}`);
    };
    const onConnect = () => {
      socket
        .timeout(8000)
        .emitWithAck("presence:sync", {})
        .then((r: { music?: { station: Station | null; playing: boolean; byName: string } | null }) => {
          if (r?.music?.station && togetherRef.current && !audio.current?.src) {
            setMusicBy(r.music.byName);
            void startAudio(r.music.station, false);
          }
        })
        .catch(() => {});
    };

    socket.on("chat:message", onMessage);
    socket.on("chat:typing", onTyping);
    socket.on("chat:read", onRead);
    socket.on("call:invite", onInvite);
    socket.on("call:accept", onAccept);
    socket.on("call:decline", onDecline);
    socket.on("call:end", onEnd);
    socket.on("call:signal", onSignal);
    socket.on("music:state", onMusic);
    socket.on("connect", onConnect);
    socket.on("connect", loadChat);
    return () => {
      socket.off("chat:message", onMessage);
      socket.off("chat:typing", onTyping);
      socket.off("chat:read", onRead);
      socket.off("call:invite", onInvite);
      socket.off("call:accept", onAccept);
      socket.off("call:decline", onDecline);
      socket.off("call:end", onEnd);
      socket.off("call:signal", onSignal);
      socket.off("music:state", onMusic);
      socket.off("connect", onConnect);
      socket.off("connect", loadChat);
    };
  }, [socket, me.id, partnerName, markRead, setChatOpen, cleanupCall, createPeer, startAudio, loadChat]);

  const value = useMemo<CommsCtx>(
    () => ({
      paired,
      partnerName,
      chatOpen,
      setChatOpen,
      messages,
      unreadChat,
      partnerTyping,
      sendMessage,
      loadOlder,
      notifyTyping,
      callState,
      callVideo,
      incomingFrom,
      startCall,
      acceptCall,
      declineCall,
      endCall,
      toggleMute,
      toggleCamera,
      muted,
      cameraOff,
      localStream,
      remoteStream,
      station,
      playing,
      together,
      setTogether,
      playStation,
      togglePlay,
      musicNeedsTap,
      musicBy,
    }),
    [paired, partnerName, chatOpen, setChatOpen, messages, unreadChat, partnerTyping, sendMessage, loadOlder, notifyTyping, callState, callVideo, incomingFrom, startCall, acceptCall, declineCall, endCall, toggleMute, toggleCamera, muted, cameraOff, localStream, remoteStream, station, playing, together, setTogether, playStation, togglePlay, musicNeedsTap, musicBy],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
