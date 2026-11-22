/**
 * Thin indirection between services and Socket.IO. Services call `bus.toUser()`
 * etc.; the realtime server installs the real implementation at startup. When
 * the web app runs without a co-located socket server (e.g. on Vercel), these
 * calls are no-ops and clients fall back to polling.
 */
export interface RealtimeBus {
  toUser(userId: string, event: string, payload: unknown): void;
  toCouple(coupleId: string, event: string, payload: unknown): void;
  toRoom(room: string, event: string, payload: unknown): void;
  isOnline(userId: string): boolean;
}

const noop: RealtimeBus = {
  toUser() {},
  toCouple() {},
  toRoom() {},
  isOnline: () => false,
};

const g = globalThis as unknown as { __twogetherBus?: RealtimeBus };

export function installBus(bus: RealtimeBus) {
  g.__twogetherBus = bus;
}

export const bus: RealtimeBus = {
  toUser: (u, e, p) => (g.__twogetherBus ?? noop).toUser(String(u), e, p),
  toCouple: (c, e, p) => (g.__twogetherBus ?? noop).toCouple(String(c), e, p),
  toRoom: (r, e, p) => (g.__twogetherBus ?? noop).toRoom(r, e, p),
  isOnline: (u) => (g.__twogetherBus ?? noop).isOnline(String(u)),
};
