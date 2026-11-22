/**
 * Plays ALL levels of ALL registered games to completion through the real
 * engines (no database) and checks difficulty really increases.
 */
import { describe, expect, it } from "vitest";
import { listEngines } from "@/games/registry";
import type { GameEngine } from "@/games/core/types";
import { BOTS } from "./helpers/bots";

function playToEnd(engine: GameEngine, levelNumber: number, players: string[], mode: "solo" | "coop" | "async") {
  const level = engine.levels.find((l) => l.levelNumber === levelNumber)!;
  const config = engine.configSchema.parse(level.config);
  let state = engine.createInitialState({ seed: `test-${levelNumber}`, mode, players, level: { levelNumber, config }, options: engine.optionsSchema.parse({}) });
  const bot = BOTS[engine.slug];
  let steps = 0;
  let now = 1_000;
  while (engine.getStatus(state).status === "active") {
    if (++steps > 20_000) throw new Error("bot did not finish");
    const st = engine.getStatus(state);
    let actorIndex = st.turn ?? 0;
    // co-op maze: move whichever player hasn't reached the heart
    if (engine.slug === "find-my-heart") actorIndex = (state as { reached: boolean[] }).reached.findIndex((r) => !r);
    const action = engine.actionSchema.parse(bot(state as never, actorIndex));
    now += 500;
    state = engine.applyAction(state, action, { playerId: players[actorIndex], index: actorIndex }, { now, elapsedMs: steps * 500 });
  }
  return { state, steps, result: engine.computeResult(state, { now, elapsedMs: 10_000 }) };
}

describe("all registered games", () => {
  const engines = listEngines();

  it("registers the five launch games", () => {
    expect(engines.map((e) => e.slug).sort()).toEqual(["find-my-heart", "know-me-quiz", "love-hangman", "love-puzzle", "match-my-heart"]);
  });

  for (const engine of engines) {
    describe(engine.meta.name, () => {
      it("has exactly 10 valid levels numbered 1..10", () => {
        expect(engine.levels.map((l) => l.levelNumber)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
        for (const l of engine.levels) expect(engine.configSchema.safeParse(l.config).success).toBe(true);
      });

      it("rewards grow with level number", () => {
        const xp = engine.levels.map((l) => l.rewards.xp);
        expect([...xp].sort((a, b) => a - b)).toEqual(xp);
      });

      for (const level of engine.levels) {
        it(`level ${level.levelNumber} (${level.title}) is completable`, () => {
          const players = engine.meta.minPlayers > 1 ? ["u1", "u2"] : ["u1"];
          const { state, result } = playToEnd(engine, level.levelNumber, players, players.length > 1 ? "async" : "solo");
          expect(engine.getStatus(state).status).toBe("completed");
          expect(result.score).toBeGreaterThan(0);
          expect(result.stars).toBeGreaterThanOrEqual(1);
          expect(result.stars).toBeLessThanOrEqual(3);
        });
      }

      if (engine.meta.supportedModes.includes("coop")) {
        it("level 3 is completable cooperatively by two players", () => {
          const { state } = playToEnd(engine, 3, ["u1", "u2"], "coop");
          expect(engine.getStatus(state).status).toBe("completed");
        });
      }
    });
  }
});

describe("difficulty progression", () => {
  const byslug = Object.fromEntries(listEngines().map((e) => [e.slug, e]));
  it("puzzle piece counts match the spec", () => {
    const counts = byslug["love-puzzle"].levels.map((l) => (l.config as { rows: number; cols: number }).rows * (l.config as { cols: number }).cols);
    expect(counts).toEqual([4, 6, 9, 12, 16, 20, 25, 36, 49, 64]);
  });
  it("memory pair counts match the spec", () => {
    expect(byslug["match-my-heart"].levels.map((l) => (l.config as { pairs: number }).pairs)).toEqual([3, 4, 5, 6, 8, 10, 12, 15, 18, 20]);
  });
  it("maze mechanics are introduced in order", () => {
    const layouts = byslug["find-my-heart"].levels.map((l) => (l.config as { layout: string[] }).layout.join(""));
    const has = (i: number, re: RegExp) => re.test(layouts[i]);
    expect(has(0, /[abcABC1-4*]/)).toBe(false);
    expect(has(3, /\*/)).toBe(true); // obstacles at level 4
    expect(has(4, /a/) && has(4, /A/)).toBe(true); // keys & doors at level 5
    expect(has(6, /[1-4]/)).toBe(true); // teleporters at level 7
    expect((byslug["find-my-heart"].levels[8].config as { timeLimitSec: number | null }).timeLimitSec).not.toBeNull(); // timed level 9
    const sizes = layouts.map((l, i) => l.length / (byslug["find-my-heart"].levels[i].config as { layout: string[] }).layout.length);
    expect(sizes[7]).toBeGreaterThan(sizes[0]);
  });
  it("hangman allows fewer mistakes as levels progress", () => {
    const lives = byslug["love-hangman"].levels.map((l) => (l.config as { maxWrong: number }).maxWrong);
    expect(lives[0]).toBeGreaterThan(lives[9]);
  });
});
