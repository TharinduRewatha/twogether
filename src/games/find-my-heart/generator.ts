import { createRng, randInt, shuffle, type Rng } from "../core/rng";
import { DIRS, posKey, type Pos } from "./grid";
import { reachable, solveMaze } from "./solver";

export interface MazeGenParams {
  seed: string;
  /** size in cells (tiles = 2n+1) */
  width: number;
  height: number;
  /** extra wall openings → loops / multiple paths */
  braid: number;
  keys: number;
  teleporters: number;
  thorns: number;
}

type Grid = string[][];

function carve(rng: Rng, w: number, h: number): Grid {
  const g: Grid = Array.from({ length: h * 2 + 1 }, () => Array(w * 2 + 1).fill("#"));
  const visited = Array.from({ length: h }, () => Array(w).fill(false));
  const stack: Array<[number, number]> = [[0, 0]];
  visited[0][0] = true;
  g[1][1] = ".";
  while (stack.length) {
    const [cy, cx] = stack[stack.length - 1];
    const options = shuffle(rng, [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ]).filter(([dy, dx]) => {
      const ny = cy + dy,
        nx = cx + dx;
      return ny >= 0 && nx >= 0 && ny < h && nx < w && !visited[ny][nx];
    });
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [dy, dx] = options[0];
    const ny = cy + dy,
      nx = cx + dx;
    visited[ny][nx] = true;
    g[cy * 2 + 1 + dy][cx * 2 + 1 + dx] = ".";
    g[ny * 2 + 1][nx * 2 + 1] = ".";
    stack.push([ny, nx]);
  }
  return g;
}

function openLoops(rng: Rng, g: Grid, count: number) {
  const candidates: Pos[] = [];
  for (let r = 1; r < g.length - 1; r++) {
    for (let c = 1; c < g[0].length - 1; c++) {
      if (g[r][c] !== "#") continue;
      const horizontal = g[r][c - 1] !== "#" && g[r][c + 1] !== "#" && g[r - 1][c] === "#" && g[r + 1][c] === "#";
      const vertical = g[r - 1][c] !== "#" && g[r + 1][c] !== "#" && g[r][c - 1] === "#" && g[r][c + 1] === "#";
      if (horizontal || vertical) candidates.push({ r, c });
    }
  }
  for (const p of shuffle(rng, candidates).slice(0, count)) g[p.r][p.c] = ".";
}

const toLayout = (g: Grid) => g.map((row) => row.join(""));

function shortestPath(layout: string[], from: Pos, to: Pos): Pos[] {
  const prev = new Map<string, Pos | null>([[posKey(from), null]]);
  const queue = [from];
  while (queue.length) {
    const p = queue.shift()!;
    if (p.r === to.r && p.c === to.c) break;
    for (const d of Object.values(DIRS)) {
      const n = { r: p.r + d.r, c: p.c + d.c };
      if ((layout[n.r]?.[n.c] ?? "#") === "#" || prev.has(posKey(n))) continue;
      prev.set(posKey(n), p);
      queue.push(n);
    }
  }
  const path: Pos[] = [];
  let cur: Pos | null | undefined = to;
  while (cur) {
    path.unshift(cur);
    cur = prev.get(posKey(cur));
  }
  return path;
}

function deadEnds(g: Grid): Pos[] {
  const out: Pos[] = [];
  for (let r = 1; r < g.length - 1; r += 2) {
    for (let c = 1; c < g[0].length - 1; c += 2) {
      if (g[r][c] !== ".") continue;
      const open = Object.values(DIRS).filter((d) => g[r + d.r][c + d.c] !== "#").length;
      if (open === 1) out.push({ r, c });
    }
  }
  return out;
}

function distances(layout: string[], from: Pos): Map<string, number> {
  const dist = new Map<string, number>([[posKey(from), 0]]);
  const q = [from];
  while (q.length) {
    const p = q.shift()!;
    for (const d of Object.values(DIRS)) {
      const n = { r: p.r + d.r, c: p.c + d.c };
      if ((layout[n.r]?.[n.c] ?? "#") === "#" || dist.has(posKey(n))) continue;
      dist.set(posKey(n), dist.get(posKey(p))! + 1);
      q.push(n);
    }
  }
  return dist;
}

/** Deterministically generates a solvable maze layout. */
export function generateMaze(params: MazeGenParams): string[] {
  for (let attempt = 0; attempt < 40; attempt++) {
    const rng = createRng(`${params.seed}:${attempt}`);
    const g = carve(rng, params.width, params.height);
    openLoops(rng, g, params.braid);
    const S = { r: 1, c: 1 };
    const H = { r: params.height * 2 - 1, c: params.width * 2 - 1 };
    const P = { r: 1, c: params.width * 2 - 1 };
    const reserved = new Set([posKey(S), posKey(H), posKey(P)]);

    // ── keys & doors: each door sits on a "bridge" of the S→H path ──
    let ok = true;
    const keyLetters = ["a", "b", "c"].slice(0, params.keys);
    for (let k = 0; k < keyLetters.length; k++) {
      // earlier doors count as open: their keys are always collectable before them
      const layout = toLayout(g).map((row) => row.replace(/[ABC]/g, "."));
      const path = shortestPath(layout, S, H).filter((p) => !reserved.has(posKey(p)));
      const lo = Math.floor(path.length * (0.35 + 0.5 * (k / Math.max(1, keyLetters.length))));
      const candidates = path.slice(lo, Math.max(lo + 1, path.length - 2));
      let placed = false;
      for (const door of candidates) {
        const region = reachable(layout, S, new Set([posKey(door)]));
        if (region.has(posKey(H))) continue; // not a bridge — could be bypassed
        const dist = distances(layout, S);
        const spots = deadEnds(g)
          .filter((p) => region.has(posKey(p)) && !reserved.has(posKey(p)))
          .sort((a, b) => (dist.get(posKey(b)) ?? 0) - (dist.get(posKey(a)) ?? 0));
        const keySpot = spots[randInt(rng, Math.min(2, spots.length))] ?? null;
        if (!keySpot) continue;
        g[door.r][door.c] = keyLetters[k].toUpperCase();
        g[keySpot.r][keySpot.c] = keyLetters[k];
        reserved.add(posKey(door));
        reserved.add(posKey(keySpot));
        placed = true;
        break;
      }
      if (!placed) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    // ── teleporters: pairs of distant dead ends ──
    const ends = shuffle(rng, deadEnds(g).filter((p) => !reserved.has(posKey(p))));
    for (let t = 0; t < params.teleporters && ends.length >= 2; t++) {
      const a = ends.shift()!;
      const b = ends.sort((x, y) => Math.abs(y.r - a.r) + Math.abs(y.c - a.c) - (Math.abs(x.r - a.r) + Math.abs(x.c - a.c))).shift()!;
      g[a.r][a.c] = String(t + 1);
      g[b.r][b.c] = String(t + 1);
      reserved.add(posKey(a));
      reserved.add(posKey(b));
    }

    // ── thorns on random floor tiles ──
    const floors: Pos[] = [];
    g.forEach((row, r) => row.forEach((ch, c) => ch === "." && !reserved.has(`${r},${c}`) && floors.push({ r, c })));
    for (const p of shuffle(rng, floors).slice(0, params.thorns)) g[p.r][p.c] = "*";

    g[S.r][S.c] = "S";
    g[H.r][H.c] = "H";
    g[P.r][P.c] = "P";
    const layout = toLayout(g);
    if (solveMaze(layout, S) !== null && solveMaze(layout, P) !== null) return layout;
  }
  throw new Error(`Could not generate a solvable maze for seed ${params.seed}`);
}
