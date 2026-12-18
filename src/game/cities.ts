/** One row of src/data/cities-*.json: [name, admin1 (state), lat, lon, population]. */
export type CityRow = [string, string, number, number, number];

export interface City {
  name: string;
  /** State code for the US; first-level division elsewhere. */
  admin: string;
  lat: number;
  lon: number;
  pop: number;
  /** "Springfield, IL": unique within a region, also used as the storage key. */
  label: string;
  /** Normalized search keys for the label (abbreviated and spelled-out variants). */
  keys: string[];
}

export function buildCities(rows: CityRow[]): City[] {
  return rows.map(([name, admin, lat, lon, pop]) => {
    const label = `${name}, ${admin}`;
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
