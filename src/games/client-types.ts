/**
 * Client-side half of the game module contract: how a game renders.
 * The platform's <GamePlayer/> handles sessions, sync, timers, sound toggles,
 * completion screens and multiplayer — a game's Board only draws its view and
 * calls `send(action)`.
 */
import type { ComponentType } from "react";
import type { SessionDTO } from "@/server/services/sessions";
import type { play } from "@/lib/sfx";
import type { GameEngine } from "./core/types";

export type ClientSession = Pick<SessionDTO, "id" | "gameSlug" | "levelNumber" | "mode" | "status" | "players" | "myIndex" | "turn" | "progress" | "timing" | "version">;

export interface BoardProps<V = unknown, A = unknown> {
  view: V;
  session: ClientSession;
  /** dispatch an action; resolves when the server accepted (or rejected) it */
  send: (action: A) => void;
  /** whether it's this player's turn (always true outside turn-based modes) */
  isMyTurn: boolean;
  /** ephemeral partner hint, e.g. { dragging: 4 } */
  partnerCursor: Record<string, unknown> | null;
  sendCursor: (data: Record<string, unknown>) => void;
  sfx: typeof play;
  /** guest preview: no partner, no persistence */
  preview?: boolean;
}

export interface SetupProps<O = Record<string, unknown>> {
  value: O;
  onChange: (o: O) => void;
  signedIn: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- heterogeneous registry of game UIs
export interface GameClientModule<V = any, A = any> {
  Board: ComponentType<BoardProps<V, A>>;
  /** optional pre-game options (image, theme, custom questions…) */
  Setup?: ComponentType<SetupProps>;
  defaultOptions?: Record<string, unknown>;
  /**
   * Optional local prediction for instant feedback (must mirror the engine).
   * Throwing means "illegal" — the action is not sent.
   */
  predict?: (view: V, action: A, myIndex: number) => V;
  /** Provide the engine to enable the guest "playable preview" on the public game page */
  engine?: GameEngine;
}
