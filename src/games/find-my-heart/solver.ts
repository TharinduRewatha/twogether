import { DIRS, isDoor, isKey, keyFor, teleportTarget, tileAt, type Pos } from "./grid";

/**
 * Breadth-first search over (position, keys held). Doors open permanently once
 * you hold their key, so "keys held" fully describes the reachable world.
 * Returns the minimum number of moves from `start` to the heart, or null if unsolvable.
 */
export function solveMaze(layout: string[], start: Pos, initialKeys = ""): number | null {
  const keyBit = (k: string) => 1 << (k.charCodeAt(0) - 97);
  let startMask = 0;
  for (const k of initialKeys) startMask |= keyBit(k);
  const seen = new Set<string>();
  const queue: Array<[Pos, number, number]> = [[start, startMask, 0]];
  seen.add(`${start.r},${start.c},${startMask}`);
  while (queue.length) {
    const [p, mask, dist] = queue.shift()!;
    if (tileAt(layout, p) === "H") return dist;
    for (const d of Object.values(DIRS)) {
      let n: Pos = { r: p.r + d.r, c: p.c + d.c };
      const ch = tileAt(layout, n);
      if (ch === "#") continue;
      if (isDoor(ch) && !(mask & keyBit(keyFor(ch)))) continue;
      let nMask = mask;
      if (isKey(ch)) nMask |= keyBit(ch);
      const tp = teleportTarget(layout, n);
      if (tp) n = tp;
      const k = `${n.r},${n.c},${nMask}`;
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push([n, nMask, dist + 1]);
    }
  }
  return null;
}

/** Plain reachability (doors treated as walls unless `passDoors`), used by the generator. */
export function reachable(layout: string[], start: Pos, blocked: Set<string> = new Set()): Set<string> {
  const out = new Set<string>([`${start.r},${start.c}`]);
  const queue: Pos[] = [start];
  while (queue.length) {
    const p = queue.shift()!;
    for (const d of Object.values(DIRS)) {
      const n = { r: p.r + d.r, c: p.c + d.c };
      const k = `${n.r},${n.c}`;
      const ch = tileAt(layout, n);
      if (ch === "#" || isDoor(ch) || blocked.has(k) || out.has(k)) continue;
      out.add(k);
      queue.push(n);
    }
  }
  return out;
}
