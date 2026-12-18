// Builds src/data/cities-world.json from a GeoNames dump (cities15000.txt).
//
//   1. Download https://download.geonames.org/export/dump/cities15000.zip and unzip it
//   2. node scripts/build-world-cities.mjs /path/to/cities15000.txt
//
// GeoNames data is CC-BY 4.0: keep the attribution in the app footer.
// Output: { countries: { code: name }, rows: [[name, country, lat, lon, pop, names, capital?], ...] }.
// `names` counts the city's names in other languages: a rough fame signal that population lacks
// (GeoNames gives some districts city-sized populations; famous cities have dozens of names).
// Row order is stable (population desc, then name, then country). The daily puzzle indexes
// into this list, so regenerating the data changes future Global dailies.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const input = process.argv[2];
if (!input) {
  console.error("usage: node scripts/build-world-cities.mjs <cities15000.txt>");
  process.exit(1);
}
const out = fileURLToPath(new URL("../src/data/cities-world.json", import.meta.url));

/** Smallest place kept: keeps the file small while still covering every country's towns. */
const MIN_POP = 50_000;
// Neighborhoods, historical, abandoned, destroyed places: not guessable cities.
const SKIP_CODES = new Set(["PPLX", "PPLH", "PPLQ", "PPLW", "PPLCH"]);

// Country names are baked into the data (not looked up in the browser) because city labels
// ("Paris, France") are also storage keys and must not change between browsers.
const displayNames = new Intl.DisplayNames(["en"], { type: "region" });
const NAME_OVERRIDES = {
  CD: "DR Congo",
  CG: "Congo",
  HK: "Hong Kong",
  MO: "Macau",
  MM: "Myanmar",
  PS: "Palestine",
  US: "United States",
  GB: "United Kingdom",
  KR: "South Korea",
  KP: "North Korea",
  CZ: "Czechia",
  BA: "Bosnia and Herzegovina",
  TL: "Timor-Leste",
  XK: "Kosovo",
};

const byKey = new Map();
for (const line of readFileSync(input, "utf8").split("\n")) {
  if (!line) continue;
  const f = line.split("\t");
  const [name, alt, lat, lon, cls, code, country, pop] = [f[1], f[3], +f[4], +f[5], f[6], f[7], f[8], +f[14]];
  if (cls !== "P" || SKIP_CODES.has(code) || pop < MIN_POP || !country) continue;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
  // Numbered city districts ("Paris 15 Vaugirard", "Marseille 08") are parts of a city, not cities.
  if (/^\S+ \d{2}\b/.test(name)) continue;
  // One place per name and country (the largest), so labels stay unique.
  const key = `${name}|${country}`;
  const prev = byKey.get(key);
  const capital = code === "PPLC";
  if (!prev || pop > prev[4]) {
    const names = alt ? alt.split(",").length : 0;
    const row = [name, country, round(lat), round(lon), pop, names];
    if (capital || prev?.[6]) row.push(1);
    byKey.set(key, row);
  } else if (capital) {
    prev[6] = 1;
  }
}

const rows = [...byKey.values()].sort(
  (a, b) => b[4] - a[4] || a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]),
);
const countries = Object.fromEntries(
  [...new Set(rows.map((r) => r[1]))].sort().map((c) => [c, NAME_OVERRIDES[c] ?? displayNames.of(c) ?? c]),
);
writeFileSync(out, JSON.stringify({ countries, rows }));
console.log(`wrote ${rows.length} cities in ${Object.keys(countries).length} countries to ${out}`);

function round(n) {
  return Math.round(n * 1e4) / 1e4;
}
