/**
 * Integration tests against a real (in-memory) MongoDB: sessions, resume,
 * idempotency, concurrency, progress/XP, access control, async quiz, duels.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { randomUUID } from "node:crypto";
import { connectDB, disconnectDB } from "@/lib/db";
import { seedDatabase } from "@/server/seed";
import { GameSession, PlayerProgress, User, XpLedger, Challenge } from "@/models";
import { registerUser } from "@/server/services/auth";
import { createInvite, joinWithCode } from "@/server/services/couples";
import { applySessionAction, getSessionDTO, startSession } from "@/server/services/sessions";
import { createCustomWord, createDuel } from "@/server/services/challenges";
import { requireEngine } from "@/games/registry";
import { BOTS } from "./helpers/bots";

let mongo: MongoMemoryServer;
let A: string, B: string, C: string;

const act = (sessionId: string, userId: string, action: unknown, actionId = randomUUID()) => applySessionAction(sessionId, userId, { actionId, action });

async function playOut(sessionId: string, players: string[]) {
  for (let i = 0; i < 5000; i++) {
    const s = await GameSession.findById(sessionId).lean();
    if (!s || s.sessionStatus !== "active") return s;
    const engine = requireEngine(s.gameSlug);
    const st = engine.getStatus(s.currentGameState);
    const idx = st.turn ?? 0;
    await act(sessionId, players[idx], BOTS[s.gameSlug](s.currentGameState as never, idx));
  }
  throw new Error("did not finish");
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDB(mongo.getUri("twogether-test"));
  await seedDatabase();
  A = (await registerUser({ username: "Alex", email: "alex@example.com", password: "lovegames1" })).id;
  B = (await registerUser({ username: "Sam", email: "sam@example.com", password: "lovegames1" })).id;
  C = (await registerUser({ username: "Eve", email: "eve@example.com", password: "lovegames1" })).id;
});

afterAll(async () => {
  await disconnectDB();
  await mongo?.stop();
});

describe("couple pairing", () => {
  it("pairs two users with an invite code (single use)", async () => {
    const invite = await createInvite(A, "Alex & Sam");
    expect(invite.inviteCode).toMatch(/^[A-Z2-9]{8}$/);
    await expect(joinWithCode(A, invite.inviteCode)).rejects.toThrow(/own invite/);
    const couple = await joinWithCode(B, invite.inviteCode);
    expect(couple.status).toBe("active");
    await expect(joinWithCode(C, invite.inviteCode)).rejects.toThrow();
  });
});

describe("solo sessions: save, resume, complete", () => {
  let sessionId: string;

  it("starts a session and resumes the exact same one", async () => {
    const s1 = await startSession(A, { gameSlug: "love-puzzle", levelNumber: 1, mode: "solo" });
    const s2 = await startSession(A, { gameSlug: "love-puzzle", levelNumber: 1, mode: "solo" });
    expect(s2.id).toBe(s1.id);
    sessionId = s1.id;
    expect(await GameSession.countDocuments({ players: A, sessionStatus: "active" })).toBe(1);
  });

  it("persists every move (state survives a 'browser close')", async () => {
    const before = await getSessionDTO(sessionId, A);
    const view = before.view as { board: number[] };
    const from = view.board.findIndex((p, i) => p !== i);
    const to = view.board.indexOf(from);
    await act(sessionId, A, { type: "swap", from, to });
    const after = await getSessionDTO(sessionId, A);
    expect((after.view as { moves: number }).moves).toBe(1);
    expect(after.version).toBe(before.version + 1);
  });

  it("ignores duplicate action ids (idempotent)", async () => {
    const dto = await getSessionDTO(sessionId, A);
    const view = dto.view as { board: number[] };
    const from = view.board.findIndex((p, i) => p !== i);
    const to = view.board.indexOf(from);
    const id = randomUUID();
    const first = await act(sessionId, A, { type: "swap", from, to }, id);
    const second = await act(sessionId, A, { type: "swap", from, to }, id);
    expect(second.duplicate).toBe(true);
    expect(second.dto.version).toBe(first.dto.version);
  });

  it("rejects invalid actions and other users", async () => {
    await expect(act(sessionId, A, { type: "teleport" })).rejects.toThrow();
    await expect(act(sessionId, C, { type: "hint" })).rejects.toThrow(/belongs to someone else/);
  });

  it("completes server-side and awards progress + XP exactly once", async () => {
    const final = await playOut(sessionId, [A]);
    expect(final?.sessionStatus).toBe("completed");
    expect(final?.result?.score).toBeGreaterThan(0);
    const progress = await PlayerProgress.findOne({ userId: A, gameSlug: "love-puzzle" }).lean();
    expect(progress?.completedLevels).toContain(1);
    expect(progress?.unlockedLevels).toContain(2);
    const user = await User.findById(A).lean();
    expect(user?.xp).toBeGreaterThan(0);
    expect(await XpLedger.countDocuments({ refKey: `session:${sessionId}:${A}` })).toBe(1);
    expect(await PlayerProgress.countDocuments({ userId: A, gameSlug: "love-puzzle" })).toBe(1);
  });

  it("keeps later levels locked until earned", async () => {
    await expect(startSession(A, { gameSlug: "love-puzzle", levelNumber: 3, mode: "solo" })).rejects.toThrow(/Complete level 2/);
    await expect(startSession(A, { gameSlug: "love-puzzle", levelNumber: 2, mode: "solo" })).resolves.toBeTruthy();
  });
});

describe("co-op sessions", () => {
  it("both partners share one session and concurrent moves are all applied", async () => {
    const s = await startSession(A, { gameSlug: "find-my-heart", levelNumber: 1, mode: "coop" });
    const joined = await startSession(B, { gameSlug: "find-my-heart", levelNumber: 1, mode: "coop" });
    expect(joined.id).toBe(s.id);
    expect(joined.myIndex).toBe(1);
    const doc = await GameSession.findById(s.id).lean();
    const engine = requireEngine("find-my-heart");
    const moveA = BOTS["find-my-heart"](doc!.currentGameState as never, 0);
    const moveB = BOTS["find-my-heart"](doc!.currentGameState as never, 1);
    await Promise.all([act(s.id, A, moveA), act(s.id, B, moveB)]);
    const after = await GameSession.findById(s.id).lean();
    expect(after!.version).toBe(2);
    expect((after!.currentGameState as { movesBy: number[] }).movesBy).toEqual([1, 1]);
    expect(engine.getStatus(after!.currentGameState).status).toBe("active");
    await expect(getSessionDTO(s.id, C)).rejects.toThrow();
  });
});

describe("asynchronous quiz", () => {
  it("hides answers from the guesser, then reveals and rewards both", async () => {
    const s = await startSession(A, { gameSlug: "know-me-quiz", levelNumber: 1, mode: "async" });
    const doc = await GameSession.findById(s.id).lean();
    const q = (doc!.currentGameState as { questions: Array<{ id: string; options?: string[] }> }).questions[0];
    await act(s.id, A, { type: "answer", qid: q.id, value: q.options![2] });
    const bView = (await getSessionDTO(s.id, B)).view as { answers: Record<string, string> };
    expect(bView.answers).toEqual({});
    await expect(act(s.id, B, { type: "answer", qid: q.id, value: "x" })).rejects.toThrow(/answering first/);
    const final = await playOut(s.id, [A, B]);
    expect(final?.sessionStatus).toBe("completed");
    expect((final?.result?.stats as { compatibility: number }).compatibility).toBe(100);
    for (const u of [A, B]) {
      const p = await PlayerProgress.findOne({ userId: u, gameSlug: "know-me-quiz" }).lean();
      expect(p?.completedLevels).toContain(1);
    }
  });
});

describe("challenges", () => {
  it("duels use the same seed for both players and pick a winner", async () => {
    const ch = await createDuel(A, { gameSlug: "match-my-heart", levelNumber: 2 });
    const sa = await startSession(A, { gameSlug: "match-my-heart", levelNumber: 2, mode: "competitive", challengeId: String(ch._id) });
    const sb = await startSession(B, { gameSlug: "match-my-heart", levelNumber: 2, mode: "competitive", challengeId: String(ch._id) });
    expect(sa.id).not.toBe(sb.id);
    const [da, db] = await Promise.all([GameSession.findById(sa.id).lean(), GameSession.findById(sb.id).lean()]);
    expect(da!.seed).toBe(db!.seed);
    await playOut(sa.id, [A]);
    await playOut(sb.id, [B]);
    const settled = await Challenge.findById(ch._id).lean();
    expect(settled?.status).toBe("completed");
    expect(settled?.results).toHaveLength(2);
  });

  it("custom secret words are never sent to the guesser", async () => {
    const ch = await createCustomWord(A, { answer: "PANCAKES", hint: "Our first breakfast", category: "Just for you" });
    const s = await startSession(B, { gameSlug: "love-hangman", levelNumber: 1, mode: "solo", challengeId: String(ch._id) });
    expect(JSON.stringify(s)).not.toContain("PANCAKES");
    await expect(startSession(C, { gameSlug: "love-hangman", levelNumber: 1, mode: "solo", challengeId: String(ch._id) })).rejects.toThrow();
    const final = await playOut(s.id, [B]);
    expect(final?.sessionStatus).toBe("completed");
  });
});
