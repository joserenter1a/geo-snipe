// Builds src/data/world-land.json: the world-atlas 50m land outline, simplified and quantized,
// so the Global map ships a fraction of the full coastline.
//
//   node scripts/build-world-map.mjs
//
// Natural Earth data (via world-atlas) is public domain.

import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { presimplify, simplify } from "topojson-simplify";
import { quantize } from "topojson-client";

const require = createRequire(import.meta.url);
const out = fileURLToPath(new URL("../src/data/world-land.json", import.meta.url));
const topo = JSON.parse(readFileSync(require.resolve("world-atlas/land-50m.json"), "utf8"));

// Drop wiggles smaller than ~0.01 square degrees: the full coastline is ~6× the US outline's
// points and makes pinch-zoom stutter on phones; this is ~2× and still sharp in the scope.
const simple = quantize(simplify(presimplify(topo), 0.01), 1e5);
writeFileSync(out, JSON.stringify(simple));
console.log(`wrote ${out}`);
