/** Built-in romantic illustrations (custom SVGs under /public/puzzles). */
export const BUILTIN_PUZZLE_IMAGES = [
  { id: "sunset-hearts", name: "Sunset Hearts" },
  { id: "moonlit-balcony", name: "Moonlit Balcony" },
  { id: "hot-air-balloons", name: "Balloon Journey" },
  { id: "paris-nights", name: "City of Lights" },
  { id: "ocean-letters", name: "Letters by the Sea" },
  { id: "garden-picnic", name: "Garden Picnic" },
  { id: "two-cities", name: "Two Cities, One Sky" },
  { id: "starry-promise", name: "Starry Promise" },
] as const;

export function puzzleImageUrl(ref: string): string {
  if (ref.startsWith("media:")) return `/api/media/${ref.slice(6)}`;
  if (ref.startsWith("builtin:")) return `/puzzles/${ref.slice(8)}.svg`;
  return "/puzzles/sunset-hearts.svg";
}
