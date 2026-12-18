import { haversineMiles } from "../geo/distance";

/**
 * One row of src/data/cities-*.json: [name, admin (US state / world country code), lat, lon,
 * population]. The world data adds more fields after these (see regions/world.ts).
 */
export type CityRow = [string, string, number, number, number, ...unknown[]];

export interface City {
  name: string;
  /** State code for the US; country code on the world map. */
  admin: string;
  lat: number;
  lon: number;
  pop: number;
  /** "Springfield, IL" or "Paris, France": unique within a region, also used as the storage key. */
  label: string;
  /** Normalized search keys for the label (abbreviated and spelled-out variants). */
  keys: string[];
}

/** `adminLabel` spells out the admin code in labels (world: "FR" → "France"); the US keeps "IL". */
export function buildCities(rows: CityRow[], adminLabel: (code: string) => string = (c) => c): City[] {
  return rows.map(([name, admin, lat, lon, pop]) => {
    const label = `${name}, ${adminLabel(admin)}`;
    const base = normalize(label);
    const keys = [...new Set([base, swapWords(base, ABBREVIATE), swapWords(base, EXPAND)])];
    return { name, admin, lat, lon, pop, label, keys };
  });
}

/** Lowercase, strip accents and punctuation: "St. Louis, MO" -> "st louis mo". */
export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[.'’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const ABBREVIATE: Record<string, string> = { saint: "st", sainte: "ste", fort: "ft", mount: "mt" };
const EXPAND: Record<string, string> = { st: "saint", ste: "sainte", ft: "fort", mt: "mount" };

function swapWords(s: string, map: Record<string, string>): string {
  return s.split(" ").map((w) => map[w] ?? w).join(" ");
}

/**
 * Autocomplete. Matches from the start of the label first, then from the start of any
 * word ("angeles" finds Los Angeles); bigger cities first within each group.
 * "springfield il" and "springfield, il" both narrow to Illinois. Expects cities
 * sorted by population, largest first.
 */
export function searchCities(cities: City[], query: string, limit = 8): City[] {
  const q = normalize(query);
  if (!q) return [];
  const starts: City[] = [];
  const words: City[] = [];
  for (const c of cities) {
    if (c.keys.some((k) => k.startsWith(q))) {
      starts.push(c);
      if (starts.length >= limit) break;
    } else if (words.length < limit && c.keys.some((k) => k.includes(" " + q))) {
      words.push(c);
    }
  }
  return [...starts, ...words].slice(0, limit);
}

/**
 * One city per area, biggest first: a city within `minMiles` of a bigger one already kept is
 * skipped, so suburbs like Gilbert, AZ (next to Phoenix) don't count as cities of their own.
 * Expects cities sorted by population, largest first.
 */
export function distinctCities(pool: City[], minPop: number, minMiles: number): City[] {
  const kept: City[] = [];
  // Kept cities by latitude band, so each city is only checked against nearby ones (the world
  // has thousands). Bands are wider than minMiles, so anything closer is in this or a next band.
  const bandDeg = minMiles / 69;
  const bands = new Map<number, City[]>();
  for (const c of pool) {
    if (c.pop < minPop) break;
    const b = Math.floor(c.lat / bandDeg);
    const near = [b - 1, b, b + 1].flatMap((i) => bands.get(i) ?? []);
    if (near.every((k) => haversineMiles(k, c) >= minMiles)) {
      kept.push(c);
      if (!bands.has(b)) bands.set(b, []);
      bands.get(b)!.push(c);
    }
  }
  return kept;
}
