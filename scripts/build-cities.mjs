// Builds src/data/cities-us.json from a GeoNames dump (cities5000.txt).
//
//   1. Download https://download.geonames.org/export/dump/cities5000.zip and unzip it
//   2. node scripts/build-cities.mjs /path/to/cities5000.txt
//
// GeoNames data is CC-BY 4.0: keep the attribution in the app footer.
// Output order is stable (population desc, then name, then state). The daily
// puzzle indexes into this list, so regenerating the data changes future dailies.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const input = process.argv[2];
if (!input) {
  console.error("usage: node scripts/build-cities.mjs <cities5000.txt>");
  process.exit(1);
}
const out = fileURLToPath(new URL("../src/data/cities-us.json", import.meta.url));

// Neighborhoods, historical, abandoned, destroyed places: not guessable cities.
const SKIP_CODES = new Set(["PPLX", "PPLH", "PPLQ", "PPLW", "PPLCH"]);
const COUNTRY = "US";

const byKey = new Map();
for (const line of readFileSync(input, "utf8").split("\n")) {
  if (!line) continue;
  const f = line.split("\t");
  const [name, lat, lon, cls, code, country, admin1, pop] =
    [f[1], +f[4], +f[5], f[6], f[7], f[8], f[10], +f[14]];
  if (country !== COUNTRY || cls !== "P" || SKIP_CODES.has(code)) continue;
  if (!admin1 || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
  const key = `${name}|${admin1}`;
  const prev = byKey.get(key);
  if (!prev || pop > prev[4]) {
    byKey.set(key, [name, admin1, round(lat), round(lon), pop]);
  }
}

const rows = [...byKey.values()].sort(
  (a, b) => b[4] - a[4] || a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]),
);
writeFileSync(out, JSON.stringify(rows));
console.log(`wrote ${rows.length} cities to ${out}`);

function round(n) {
  return Math.round(n * 1e4) / 1e4;
}
