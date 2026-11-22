/**
 * Socket.IO server: authenticated connections, private couple rooms, presence,
 * authoritative game actions, chat, WebRTC call signaling and synced music.
 * All game rules run through the same session service as the HTTP API.
 */
import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/rate-limit";
import { User } from "@/models";
import { installBus } from "./bus";
import { verifySocketToken } from "./token";
import { applySessionAction, getSessionDTO, getSessionForUser } from "../services/sessions";
import { getActivePair } from "../services/couples";
import { markRead, sendMessage } from "../services/chat";
import { AppError } from "../services/errors";

type Ack = (res: unknown) => void;
interface SocketData {
  userId: string;
  name: string;
  sessions: Set<string>;
}

const online = new Map<string, number>();
const activity = new Map<string, { gameSlug?: string; sessionId?: string; label?: string; at: number } | null>();
const musicState = new Map<string, unknown>();
const offlineTimers = new Map<string, NodeJS.Timeout>();

const stationSchema = z.object({
  id: z.string().max(80),
  name: z.string().max(120),
  url: z.string().url().max(500).refine((u) => u.startsWith("https://"), "https only"),
  favicon: z.string().max(500).optional().nullable(),
  tags: z.string().max(200).optional().nullable(),
  country: z.string().max(60).optional().nullable(),
});
const musicSchema = z.object({ station: stationSchema.nullable(), playing: z.boolean() });
const sessionRef = z.object({ sessionId: z.string().regex(/^[a-f0-9]{24}$/) });
const callSchema = z.object({ callId: z.string().min(6).max(64).regex(/^[A-Za-z0-9_-]+$/), video: z.boolean().optional() });
const signalSchema = z.object({ callId: z.string().max(64), data: z.record(z.string(), z.unknown()) });

function errorPayload(err: unknown) {
  if (err instanceof AppError) return { ok: false, error: err.message, code: err.code };
  if (err instanceof z.ZodError) return { ok: false, error: "Invalid request", code: "validation" };
  console.error("[socket] unexpected error", err);
  return { ok: false, error: "Something went wrong", code: "internal" };
}

function safe(socket: Socket, handler: (payload: unknown, ack: Ack) => Promise<void>, limit: { limit: number; windowMs: number } = LIMITS.write) {
  return async (payload: unknown, ack?: Ack) => {
    const reply: Ack = typeof ack === "function" ? ack : () => {};
    const data = socket.data as SocketData;
    const r = rateLimit(`sock:${data.userId}:${handler.name || "evt"}`, limit.limit, limit.windowMs);
    if (!r.ok) return reply({ ok: false, error: "Slow down a little", code: "rate_limited" });
    try {
      await handler(payload, reply);
    } catch (err) {
      reply(errorPayload(err));
    }
  };
}

export function attachSocketServer(httpServer: HttpServer, opts: { corsOrigins?: string[] } = {}) {
  const io = new Server(httpServer, {
    path: "/socket.io",
    cors: opts.corsOrigins?.length ? { origin: opts.corsOrigins, credentials: true } : undefined,
    connectionStateRecovery: { maxDisconnectionDuration: 2 * 60_000, skipMiddlewares: false },
    pingInterval: 20_000,
    pingTimeout: 20_000,
    maxHttpBufferSize: 256 * 1024,
  });

  installBus({
    toUser: (u, e, p) => io.to(`user:${u}`).emit(e, p),
    toCouple: (c, e, p) => c && io.to(`couple:${c}`).emit(e, p),
    toRoom: (r, e, p) => io.to(r).emit(e, p),
    isOnline: (u) => (online.get(u) ?? 0) > 0,
  });

  io.use(async (socket, next) => {
    try {
      const token = (socket.handshake.auth as { token?: string })?.token;
      if (!token) return next(new Error("unauthorized"));
      const userId = await verifySocketToken(token);
      await connectDB();
      const user = await User.findById(userId).select("username disabled").lean();
      if (!user || user.disabled) return next(new Error("unauthorized"));
      socket.data = { userId, name: user.username, sessions: new Set() } satisfies SocketData;
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const data = socket.data as SocketData;
    const { userId } = data;
    socket.join(`user:${userId}`);

    const timer = offlineTimers.get(userId);
    if (timer) clearTimeout(timer);
    const wasOnline = (online.get(userId) ?? 0) > 0;
    online.set(userId, (online.get(userId) ?? 0) + 1);

    // NOTE: event handlers below are registered synchronously so events sent
    // right after connecting are never lost; couple-room setup runs async.
    void getActivePair(userId)
      .then((pair) => {
        if (!pair || !socket.connected) return;
        const coupleRoom = `couple:${pair.couple._id}`;
        socket.join(coupleRoom);
        if (!wasOnline) socket.to(coupleRoom).emit("presence:update", { userId, online: true, activity: activity.get(userId) ?? null });
      })
      .catch(() => {});

    const partnerOf = async () => (await getActivePair(userId))?.partnerId ?? null;

    /* ── presence ── */
    socket.on(
      "presence:sync",
      safe(socket, async function presenceSync(_p, ack) {
        const p = await getActivePair(userId);
        if (!p) return ack({ ok: true, partner: null });
        if (!socket.rooms.has(`couple:${p.couple._id}`)) socket.join(`couple:${p.couple._id}`);
        ack({
          ok: true,
          partner: { userId: p.partnerId, online: (online.get(p.partnerId) ?? 0) > 0, activity: activity.get(p.partnerId) ?? null },
          music: musicState.get(String(p.couple._id)) ?? null,
        });
      }),
    );
    socket.on(
      "presence:activity",
      safe(socket, async function presenceActivity(payload, ack) {
        const a = z
          .object({ gameSlug: z.string().max(60).optional(), sessionId: z.string().max(24).optional(), label: z.string().max(80).optional() })
          .nullable()
          .parse(payload);
        activity.set(userId, a ? { ...a, at: Date.now() } : null);
        const p = await getActivePair(userId);
        if (p) socket.to(`couple:${p.couple._id}`).emit("presence:update", { userId, online: true, activity: activity.get(userId) });
        ack({ ok: true });
      }),
    );

    /* ── game sessions ── */
    socket.on(
      "session:join",
      safe(socket, async function sessionJoin(payload, ack) {
        const { sessionId } = sessionRef.parse(payload);
        await getSessionForUser(sessionId, userId); // authorization
        socket.join(`session:${sessionId}`);
        data.sessions.add(sessionId);
        socket.to(`session:${sessionId}`).emit("session:presence", { sessionId, userId, joined: true });
        ack({ ok: true, dto: await getSessionDTO(sessionId, userId) });
      }),
    );
    socket.on("session:leave", (payload: unknown) => {
      const r = sessionRef.safeParse(payload);
      if (!r.success) return;
      socket.leave(`session:${r.data.sessionId}`);
      data.sessions.delete(r.data.sessionId);
      socket.to(`session:${r.data.sessionId}`).emit("session:presence", { sessionId: r.data.sessionId, userId, joined: false });
    });
    socket.on(
      "session:action",
      safe(
        socket,
        async function sessionAction(payload, ack) {
          const { sessionId, ...rest } = z.object({ sessionId: z.string().regex(/^[a-f0-9]{24}$/) }).passthrough().parse(payload);
          const out = await applySessionAction(sessionId, userId, rest);
          ack({ ok: true, ...out });
        },
        LIMITS.action,
      ),
    );
    /** ephemeral hints for partners (e.g. "partner is dragging piece 7"); never persisted */
    socket.on("session:cursor", (payload: unknown) => {
      const r = z.object({ sessionId: z.string().max(24), data: z.record(z.string(), z.unknown()) }).safeParse(payload);
      if (!r.success || !data.sessions.has(r.data.sessionId)) return;
      if (!rateLimit(`cursor:${userId}`, 30, 1000).ok) return;
      socket.volatile.to(`session:${r.data.sessionId}`).emit("session:cursor", { sessionId: r.data.sessionId, userId, data: r.data.data });
    });

    /* ── chat ── */
    socket.on(
      "chat:send",
      safe(
        socket,
        async function chatSend(payload, ack) {
          const msg = await sendMessage(userId, payload);
          ack({ ok: true, message: msg });
        },
        LIMITS.chat,
      ),
    );
    socket.on("chat:typing", async (payload: unknown) => {
      if (!rateLimit(`typing:${userId}`, 10, 5000).ok) return;
      const partner = await partnerOf();
      if (partner) io.to(`user:${partner}`).emit("chat:typing", { userId, typing: Boolean((payload as { typing?: boolean })?.typing) });
    });
    socket.on(
      "chat:read",
      safe(socket, async function chatRead(_p, ack) {
        ack({ ok: true, count: await markRead(userId) });
      }),
    );

    /* ── WebRTC call signaling (media flows peer-to-peer, never through us) ── */
    const relayToPartner = (event: string, schema: z.ZodTypeAny) =>
      safe(
        socket,
        async function callRelay(payload, ack) {
          const body = schema.parse(payload) as Record<string, unknown>;
          const partner = await partnerOf();
          if (!partner) return ack({ ok: false, error: "Pair with your partner to call" });
          if (event === "call:invite" && !((online.get(partner) ?? 0) > 0)) return ack({ ok: false, error: "Your partner is offline right now", code: "offline" });
          io.to(`user:${partner}`).emit(event, { ...body, from: userId, fromName: data.name });
          ack({ ok: true });
        },
        { limit: 300, windowMs: 60_000 },
      );
    socket.on("call:invite", relayToPartner("call:invite", callSchema));
    socket.on("call:accept", relayToPartner("call:accept", callSchema));
    socket.on("call:decline", relayToPartner("call:decline", callSchema));
    socket.on("call:end", relayToPartner("call:end", callSchema));
    socket.on("call:signal", relayToPartner("call:signal", signalSchema));

    /* ── Listen together (radio) ── */
    socket.on(
      "music:set",
      safe(socket, async function musicSet(payload, ack) {
        const state = musicSchema.parse(payload);
        const p = await getActivePair(userId);
        if (!p) return ack({ ok: false, error: "Pair with your partner to listen together" });
        const full = { ...state, by: userId, byName: data.name, at: Date.now() };
        musicState.set(String(p.couple._id), full);
        socket.to(`couple:${p.couple._id}`).emit("music:state", full);
        ack({ ok: true });
      }),
    );

    socket.on("couple:refresh", async () => {
      const p = await getActivePair(userId);
      if (p) socket.join(`couple:${p.couple._id}`);
    });

    socket.on("disconnect", () => {
      const n = (online.get(userId) ?? 1) - 1;
      online.set(userId, Math.max(0, n));
      for (const s of data.sessions) socket.to(`session:${s}`).emit("session:presence", { sessionId: s, userId, joined: false });
      if (n > 0) return;
      // grace period so page reloads don't flash "offline" to the partner
      offlineTimers.set(
        userId,
        setTimeout(async () => {
          offlineTimers.delete(userId);
          if ((online.get(userId) ?? 0) > 0) return;
          activity.delete(userId);
          const p = await getActivePair(userId).catch(() => null);
          if (p) io.to(`couple:${p.couple._id}`).emit("presence:update", { userId, online: false, activity: null });
          io.to(`user:${p?.partnerId ?? ""}`).emit("call:end", { callId: "*", from: userId });
        }, 4000),
      );
    });
  });

  console.log("⚡ Socket.IO realtime server attached");
  return io;
}
