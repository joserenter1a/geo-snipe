import { geoAlbersUsa, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import nationTopo from "us-atlas/nation-10m.json";
import rows from "../data/cities-us.json";
import { buildCities, type City, type CityRow } from "../game/cities";
import type { Region } from "./types";
import { haversineMiles } from "../geo/distance";
import { US_STATES } from "../data/us-states";

const WIDTH = 975;
const HEIGHT = 610;

// NYC boroughs are listed separately in the data. They stay guessable but never become targets.
const NOT_TARGETS = new Set([
  "Brooklyn, NY",
  "Queens, NY",
  "Manhattan, NY",
  "The Bronx, NY",
  "Staten Island, NY",
  "Meads, KY", // GeoNames record for an unincorporated area, not a city anyone knows
]);

const topo = nationTopo as unknown as Topology<{ nation: GeometryCollection }>;
const land = feature(topo, topo.objects.nation);

// Albers USA draws Alaska and Hawaii as insets. Distances still come from real lat/lon.
const projection = geoAlbersUsa().fitExtent(
  [
    [10, 10],
    [WIDTH - 10, HEIGHT - 10],
  ],
  land,
);

const project = (c: { lat: number; lon: number }) =>
  projection([c.lon, c.lat]) as [number, number] | null;

const cities = buildCities(rows as CityRow[]).filter((c) => project(c) !== null);
const targets = cities.filter((c) => !NOT_TARGETS.has(c.label));
const invert = (p: [number, number]) => {
  const ll = projection.invert?.(p);
  return ll ? { lat: ll[1], lon: ll[0] } : null;
};

/**
 * One city per area, biggest first: a city within `minMiles` of a bigger one already kept is
 * skipped, so suburbs like Gilbert, AZ (next to Phoenix) don't count as cities of their own.
 */
function distinctCities(pool: City[], minPop: number, minMiles: number): City[] {
  const kept: City[] = [];
  for (const c of pool) {
    if (c.pop < minPop) break;
    if (kept.every((k) => haversineMiles(k, c) >= minMiles)) kept.push(c);
  }
  return kept;
}

const distinct = distinctCities(targets, 25_000, 25);
const major = distinct.filter((c) => c.pop >= 150_000);

const between = (min: number, max = Infinity) => (c: City) => c.pop >= min && c.pop < max;

export const us: Region = {
  id: "us",
  name: "United States",
  width: WIDTH,
  height: HEIGHT,
  landPath: geoPath(projection)(land) ?? "",
  project,
  invert,
  cities,
  adminName: (code) => US_STATES[code] ?? code,
  byLabel: new Map(cities.map((c) => [c.label, c])),
  targetTiers: {
    easy: targets.filter(between(300_000)),
    medium: targets.filter(between(100_000, 300_000)),
    hard: targets.filter(between(50_000, 100_000)),
  },
  snipeTiers: {
    easy: major,
    extreme: targets,
  },
  snipeDaily: {
    easy: major,
    medium: distinct.filter(between(60_000, 150_000)),
    hard: distinct.filter(between(25_000, 60_000)),
  },
};
