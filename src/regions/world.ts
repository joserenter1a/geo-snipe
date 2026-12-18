import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { MultiPolygon, Polygon, Position } from "geojson";
import landTopo from "../data/world-land.json";
import data from "../data/cities-world.json";
import { buildCities, distinctCities, type City } from "../game/cities";
import type { Region } from "./types";

const WIDTH = 975;
const PAD = 10;

/** [name, country code, lat, lon, population, names in other languages, capital?]. */
type WorldRow = [string, string, number, number, number, number, 1?];

const countries = data.countries as Record<string, string>;
const rows = data.rows as WorldRow[];

// Land outline without Antarctica: nobody is guessing cities there, and it eats a third of the map.
// Pre-simplified from world-atlas's 50m outline by scripts/build-world-map.mjs.
const topo = landTopo as unknown as Topology<{ land: GeometryCollection }>;
const landAll = feature(topo, topo.objects.land);
const polygons: Position[][][] = landAll.features.flatMap((f) => {
  const g = f.geometry as Polygon | MultiPolygon;
  return g.type === "Polygon" ? [g.coordinates] : g.coordinates;
});
const land: MultiPolygon = {
  type: "MultiPolygon",
  coordinates: polygons.filter((p) => p[0].some(([, lat]) => lat > -60)),
};

// Natural Earth: the familiar world-map look. Height follows the land's shape at this width.
const projection = geoNaturalEarth1().fitWidth(WIDTH - 2 * PAD, land);
const [[, y0], [, y1]] = geoPath(projection).bounds(land);
const HEIGHT = Math.ceil(y1 - y0) + 2 * PAD;
projection.fitExtent(
  [
    [PAD, PAD],
    [WIDTH - PAD, HEIGHT - PAD],
  ],
  land,
);

const project = (c: { lat: number; lon: number }) => projection([c.lon, c.lat]) as [number, number];

/** Off the edge of the globe, invert returns nonsense: only accept points that project back. */
const invert = (p: [number, number]) => {
  const ll = projection.invert?.(p);
  if (!ll || !Number.isFinite(ll[0]) || !Number.isFinite(ll[1])) return null;
  if (Math.abs(ll[0]) > 180 || Math.abs(ll[1]) > 90) return null;
  const back = projection(ll);
  if (!back || Math.hypot(back[0] - p[0], back[1] - p[1]) > 0.5) return null;
  return { lat: ll[1], lon: ll[0] };
};

const cities = buildCities(rows, (code) => countries[code] ?? code);
const fame = new Map(cities.map((c, i) => [c, rows[i][5]]));
const capitals = new Set(cities.filter((_, i) => rows[i][6] === 1));
const famous = (minNames: number) => (c: City) => (fame.get(c) ?? 0) >= minNames;

/**
 * Targets are one city per area (no suburbs or boroughs), and each country contributes only its
 * biggest few per tier, so the easy rounds aren't all Chinese and Indian megacities most players
 * have never heard of. Population alone isn't enough: GeoNames gives some Indian districts
 * city-sized populations, so targets also need a few names in other languages (famous cities
 * have dozens; Paris over 100).
 */
const distinct = distinctCities(cities, 150_000, 40).filter(famous(15));

function perCountry(pool: City[], max: number, skip: Set<City>): City[] {
  const count = new Map<string, number>();
  return pool.filter((c) => {
    if (skip.has(c)) return false;
    const n = count.get(c.admin) ?? 0;
    if (n >= max) return false;
    count.set(c.admin, n + 1);
    return true;
  });
}

const byPop = (a: City, b: City) => b.pop - a.pop;
// Easy: big capitals, plus each country's 2 biggest well-known cities over 3M.
const easy = [
  ...new Set([
    ...distinct.filter((c) => capitals.has(c) && c.pop >= 1_500_000),
    ...perCountry(distinct.filter((c) => c.pop >= 3_000_000 && famous(40)(c)), 2, new Set()),
  ]),
].sort(byPop);
// Medium: each country's next 6 cities over 750k, plus the remaining capitals.
const medium = [
  ...new Set([
    ...perCountry(distinct.filter((c) => c.pop >= 750_000), 6, new Set(easy)),
    ...distinct.filter((c) => capitals.has(c) && !easy.includes(c)),
  ]),
].sort(byPop);
// Hard: regional cities, at most 15 per country.
const hard = perCountry(distinct, 15, new Set([...easy, ...medium]));

export const world: Region = {
  id: "world",
  name: "World",
  short: "Global",
  icon: "🌍",
  scale: 3,
  heroCities: ["Los Angeles, United States", "London, United Kingdom", "Cairo, Egypt", "Tokyo, Japan", "Sydney, Australia"],
  width: WIDTH,
  height: HEIGHT,
  // 2 decimals (~1/100 of a map unit) is still sharp at full scope zoom and keeps the path smaller.
  landPath: geoPath(projection).digits(2)(land) ?? "",
  project,
  invert,
  cities,
  adminName: (code) => countries[code] ?? code,
  byLabel: new Map(cities.map((c) => [c.label, c])),
  targetTiers: { easy, medium, hard },
  snipeTiers: {
    easy: [...easy, ...medium],
    extreme: [...easy, ...medium, ...hard],
  },
  snipeDaily: { easy, medium, hard },
};
