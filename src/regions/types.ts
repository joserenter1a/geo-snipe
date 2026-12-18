import type { City } from "../game/cities";
import type { SnipePool, TargetPool } from "../game/puzzle";

/**
 * Everything the game needs to know about a playable area. The US is the first one;
 * world/country regions plug in by providing the same shape.
 */
export interface Region extends TargetPool, SnipePool {
  id: string;
  name: string;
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
