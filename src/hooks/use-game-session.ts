"use client";
/**
 * Client-side session sync — generic for every game.
 *  - sends actions through Socket.IO (HTTP fallback), strictly in order
 *  - optimistic prediction for games that allow it, reconciled with server state
 *  - applies partner updates pushed by the server (versioned, never goes backwards)
 *  - re-joins & resyncs after reconnects; polls when sockets are unavailable
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { SessionDTO } from "@/server/services/sessions";
import type { GameClientModule } from "@/games/client-types";
import { apiFetch, ApiError, uid } from "@/lib/api-client";
import { useRealtime } from "@/components/providers/realtime-provider";
import { play } from "@/lib/sfx";

interface ActionResult {
  ok?: boolean;
  dto?: SessionDTO;
  duplicate?: boolean;
  finished?: boolean;
  error?: string;
  code?: string;
}

export function useGameSession(initial: SessionDTO, mod: GameClientModule | null) {
  const { socket, connected } = useRealtime();
  const [server, setServer] = useState<SessionDTO>(initial);
  const serverRef = useRef(server);
  const [pending, setPending] = useState<Array<{ id: string; action: unknown }>>([]);
  const pendingRef = useRef(pending);
  const queueRunning = useRef(false);
  const [partnerHere, setPartnerHere] = useState(false);
  const [partnerCursor, setPartnerCursor] = useState<Record<string, unknown> | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const accept = useCallback((dto: SessionDTO | undefined) => {
    if (!dto || dto.id !== serverRef.current.id) return;
    if (dto.version < serverRef.current.version) return; // never go backwards
    serverRef.current = dto;
    setServer(dto);
  }, []);

  const setPendingBoth = (p: Array<{ id: string; action: unknown }>) => {
    pendingRef.current = p;
    setPending(p);
  };

  const transmit = useCallback(
    async (actionId: string, action: unknown): Promise<ActionResult> => {
      const sessionId = serverRef.current.id;
      if (socket?.connected) {
        try {
          return (await socket.timeout(10_000).emitWithAck("session:action", { sessionId, actionId, action })) as ActionResult;
        } catch {
          /* timed out → retry over HTTP with the same id (idempotent) */
        }
      }
      try {
        return { ok: true, ...(await apiFetch<ActionResult>(`/api/sessions/${sessionId}/actions`, { body: { actionId, action } })) };
      } catch (e) {
        return { ok: false, error: (e as Error).message, code: e instanceof ApiError ? e.code : undefined };
      }
    },
    [socket],
  );

  const runQueue = useCallback(async () => {
    if (queueRunning.current) return;
    queueRunning.current = true;
    try {
      while (pendingRef.current.length) {
        const item = pendingRef.current[0];
        const res = await transmit(item.id, item.action);
        if (res.ok === false) {
          setLastError(res.error ?? "That move didn't go through");
          if (res.code !== "rule_violation") toast.error(res.error ?? "Couldn't send that move");
          play("error");
          // the server is authoritative: drop remaining predictions and resync
          setPendingBoth([]);
          apiFetch<{ session: SessionDTO }>(`/api/sessions/${serverRef.current.id}`)
            .then((d) => accept(d.session))
            .catch(() => {});
          break;
        }
        accept(res.dto);
        setPendingBoth(pendingRef.current.slice(1));
      }
    } finally {
      queueRunning.current = false;
    }
  }, [transmit, accept]);

  /** what the player sees: server state + local predictions */
  const view = useMemo(() => {
    if (!mod?.predict || !pending.length) return server.view;
    try {
      return pending.reduce((v, p) => mod.predict!(v as never, p.action as never, server.myIndex), server.view);
    } catch {
      return server.view;
    }
  }, [server, pending, mod]);

  const send = useCallback(
    (action: unknown) => {
      if (serverRef.current.status !== "active") return;
      if (mod?.predict) {
        try {
          // validate locally first: illegal moves never hit the network
          mod.predict(view as never, action as never, serverRef.current.myIndex);
        } catch (e) {
          setLastError((e as Error).message);
          play("error");
          return;
        }
      }
      setLastError(null);
      setPendingBoth([...pendingRef.current, { id: uid(), action }]);
      void runQueue();
    },
    [mod, view, runQueue],
  );

  // ── socket: join the session room, receive partner updates, resync on reconnect ──
  useEffect(() => {
    if (!socket) return;
    const sessionId = initial.id;
    const join = () =>
      socket
        .timeout(8000)
        .emitWithAck("session:join", { sessionId })
        .then((res: ActionResult) => res?.ok && accept(res.dto))
        .catch(() => {});
    const onUpdate = (p: { sessionId: string; actorId: string; dto: SessionDTO }) => {
      if (p.sessionId !== sessionId) return;
      // our own moves are applied via their ack (keeps predictions consistent);
      // partner moves arrive here
      const myId = p.dto.players[p.dto.myIndex]?.id;
      if (p.actorId === myId && pendingRef.current.length) return;
      if (p.dto.version > serverRef.current.version) {
        accept(p.dto);
        if (p.actorId !== myId) play("tap");
      }
    };
    const onPresence = (p: { sessionId: string; userId: string; joined: boolean }) => {
      if (p.sessionId === sessionId) setPartnerHere(p.joined);
    };
    const onCursor = (p: { sessionId: string; data: Record<string, unknown> }) => {
      if (p.sessionId === sessionId) setPartnerCursor(p.data);
    };
    socket.on("connect", join);
    socket.on("session:update", onUpdate);
    socket.on("session:presence", onPresence);
    socket.on("session:cursor", onCursor);
    if (socket.connected) join();
    return () => {
      socket.emit("session:leave", { sessionId });
      socket.off("connect", join);
      socket.off("session:update", onUpdate);
      socket.off("session:presence", onPresence);
      socket.off("session:cursor", onCursor);
    };
  }, [socket, initial.id, accept]);

  // ── fallback polling when realtime is unavailable (multi-player sessions only) ──
  useEffect(() => {
    if (connected || server.players.length < 2 || server.status !== "active") return;
    const t = setInterval(() => {
      if (pendingRef.current.length) return;
      apiFetch<{ session: SessionDTO }>(`/api/sessions/${initial.id}`)
        .then((d) => accept(d.session))
        .catch(() => {});
    }, 4000);
    return () => clearInterval(t);
  }, [connected, server.players.length, server.status, initial.id, accept]);

  const sendCursor = useCallback(
    (data: Record<string, unknown>) => {
      socket?.volatile.emit("session:cursor", { sessionId: initial.id, data });
    },
    [socket, initial.id],
  );

  const reload = useCallback(async () => {
    const d = await apiFetch<{ session: SessionDTO }>(`/api/sessions/${initial.id}`);
    accept(d.session);
  }, [initial.id, accept]);

  return { server, view, send, pending: pending.length, partnerHere, partnerCursor, sendCursor, lastError, connected, reload };
}
