/** Shared scoring helpers so all games feel consistent. */

export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

/**
 * Stars from an efficiency ratio (actual / optimal, ≥ 1).
 * ≤ threeStar ⇒ 3★, ≤ twoStar ⇒ 2★, otherwise 1★.
 */
export function starsFromRatio(ratio: number, threeStar: number, twoStar: number): number {
  if (ratio <= threeStar) return 3;
  if (ratio <= twoStar) return 2;
  return 1;
}

/**
 * Standard score formula: a base that scales with level size, minus penalties.
 * Always ≥ 10% of base so a completed level is never worth 0.
 */
export function standardScore(opts: {
  base: number;
  extraMoves: number;
  movePenalty: number;
  elapsedMs: number;
  parTimeMs: number;
  timePenaltyPerSec: number;
  hintsUsed?: number;
  hintPenalty?: number;
}): number {
  const overTimeSec = Math.max(0, (opts.elapsedMs - opts.parTimeMs) / 1000);
  const raw =
    opts.base -
    Math.max(0, opts.extraMoves) * opts.movePenalty -
    overTimeSec * opts.timePenaltyPerSec -
    (opts.hintsUsed ?? 0) * (opts.hintPenalty ?? 0);
  return Math.round(clamp(raw, opts.base * 0.1, opts.base));
}

/** Levenshtein distance, used for fuzzy text answers */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[b.length];
}

export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\b(the|a|an|my|our)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** True when two free-text answers are "the same" (case, articles, small typos ignored). */
export function fuzzyMatch(a: string, b: string): boolean {
  const x = normalizeText(a);
  const y = normalizeText(b);
  if (!x || !y) return false;
  if (x === y) return true;
  if (x.length >= 4 && y.length >= 4 && (x.includes(y) || y.includes(x))) return true;
  const tolerance = Math.max(x.length, y.length) <= 5 ? 1 : 2;
  return levenshtein(x, y) <= tolerance;
}
