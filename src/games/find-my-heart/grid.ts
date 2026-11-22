/**
 * Maze layout legend (one character per tile, rows are strings):
 *   #  wall            .  floor          S  start (player 1)   P  start (player 2, co-op)
 *   H  heart (goal)    a-c keys          A-C doors (need matching key)
 *   1-4 teleporters (exactly two of each digit)               *  thorns (passable, +3 move penalty)
 */
export type Pos = { r: number; c: number };
export type Dir = "up" | "down" | "left" | "right";

export const DIRS: Record<Dir, Pos> = {
  up: { r: -1, c: 0 },
  down: { r: 1, c: 0 },
  left: { r: 0, c: -1 },
  right: { r: 0, c: 1 },
};

export const THORN_PENALTY = 3;

export const isKey = (ch: string) => ch >= "a" && ch <= "c";
export const isDoor = (ch: string) => ch >= "A" && ch <= "C" && ch !== "H";
export const isTeleporter = (ch: string) => ch >= "1" && ch <= "4";
export const keyFor = (door: string) => door.toLowerCase();

export function findAll(layout: string[], ch: string): Pos[] {
  const out: Pos[] = [];
  layout.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === ch) out.push({ r, c });
  });
  return out;
}

export function tileAt(layout: string[], p: Pos): string {
  return layout[p.r]?.[p.c] ?? "#";
}

export function teleportTarget(layout: string[], p: Pos): Pos | null {
  const ch = tileAt(layout, p);
  if (!isTeleporter(ch)) return null;
  const pair = findAll(layout, ch).find((q) => q.r !== p.r || q.c !== p.c);
  return pair ?? null;
}

export const posKey = (p: Pos) => `${p.r},${p.c}`;

export function validateLayout(layout: string[]): string | null {
  if (!layout.length) return "Layout is empty";
  const w = layout[0].length;
  if (layout.some((r) => r.length !== w)) return "All rows must have the same length";
  if (!/^[#.SPHabcABC1234*]+$/.test(layout.join(""))) return "Layout contains unknown characters";
  if (findAll(layout, "S").length !== 1) return "Layout needs exactly one S";
  if (findAll(layout, "H").length !== 1) return "Layout needs exactly one H";
  if (findAll(layout, "P").length > 1) return "At most one P";
  for (const d of ["1", "2", "3", "4"]) {
    const n = findAll(layout, d).length;
    if (n !== 0 && n !== 2) return `Teleporter ${d} must appear exactly twice`;
  }
  return null;
}
