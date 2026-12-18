import type { Region, RegionId } from "./types";

// Regions load on demand so picking one doesn't ship every map's data up front.
const loaders: Record<RegionId, () => Promise<Region>> = {
  us: () => import("./us").then((m) => m.us),
  world: () => import("./world").then((m) => m.world),
};

/** Picker order. */
export const REGIONS: { id: RegionId; short: string; icon: string }[] = [
  { id: "world", short: "Global", icon: "🌍" },
  { id: "us", short: "US", icon: "🇺🇸" },
];

export function isRegionId(id: string): id is RegionId {
  return id in loaders;
}

export function loadRegion(id: RegionId): Promise<Region> {
  const load = loaders[id];
  if (!load) return Promise.reject(new Error(`Unknown region: ${id}`));
  return load();
}
