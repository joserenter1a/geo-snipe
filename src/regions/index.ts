import type { Region } from "./types";

// Regions load on demand so a future world mode doesn't ship every country's data up front.
const loaders: Record<string, () => Promise<Region>> = {
  us: () => import("./us").then((m) => m.us),
};

export function loadRegion(id: string): Promise<Region> {
  const load = loaders[id];
  if (!load) return Promise.reject(new Error(`Unknown region: ${id}`));
  return load();
}
