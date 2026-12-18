import type { City } from "../game/cities";
import type { SnipePool, TargetPool } from "../game/puzzle";

export type RegionId = "us" | "world";

/**
 * Everything the game needs to know about a playable area. The US is the first one;
 * world/country regions plug in by providing the same shape.
 */
export interface Region extends TargetPool, SnipePool {
  id: RegionId;
  name: string;
  /** Picker and title label: "US", "Global". */
  short: string;
  icon: string;
  /**
   * Distance multiplier vs the US map. Scoring, scope sway and bot misses all stretch by it,
   * so a shot that's equally good relative to the map scores the same everywhere.
   */
  scale: number;
  /** Labels of the cities the home screen's animation snipes, in order. */
  heroCities: string[];
  /** SVG viewBox size the outline is drawn in. */
  width: number;
  height: number;
  /** Precomputed SVG path for the land outline (no internal borders, no labels). */
  landPath: string;
  /** Lat/lon to map coordinates; null if the point is off the map. */
  project(c: { lat: number; lon: number }): [number, number] | null;
  /** Map coordinates back to lat/lon (where a City Snipe shot landed). */
  invert(p: [number, number]): { lat: number; lon: number } | null;
  /** Every guessable place, largest population first. */
  cities: City[];
  /** Full name of a city's state/province, for display. */
  adminName(code: string): string;
  byLabel: Map<string, City>;
}
