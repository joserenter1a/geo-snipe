import type { City } from "./cities";
import { hashString, mulberry32 } from "./random";

export type Tier = "easy" | "medium" | "hard";

export interface TargetPool {
  id: string;
  targetTiers: Record<Tier, City[]>;
}

export type SnipeDifficulty = "easy" | "extreme";

export interface SnipePool {
  id: string;
  snipeTiers: Record<SnipeDifficulty, City[]>;
  /** Daily City Snipe ramps up: major cities, then regional cities, then a town. */
  snipeDaily: Record<Tier, City[]>;
}

export const ROUNDS = 5;
/** Difficulty for each round of a game: starts with big cities, ends with smaller ones. */
export const ROUND_TIERS: Tier[] = ["easy", "easy", "medium", "medium", "hard"];

/** The first daily puzzle; puzzle numbers count from here. */
const DAILY_EPOCH = "2026-12-18";

/** Same five cities for everyone on a given local date. */
export function dailyTargets(pool: TargetPool, dateKey: string): City[] {
  return pickTargets(pool, mulberry32(hashString(`${pool.id}:${dateKey}`)));
}

export function practiceTargets(pool: TargetPool, seed: number): City[] {
  return pickTargets(pool, mulberry32(seed));
}

/** Same five City Snipe targets for everyone on a given local date (separate from Pin Drop's daily). */
export function dailySnipeTargets(pool: SnipePool, dateKey: string): City[] {
  const rng = mulberry32(hashString(`${pool.id}:snipe:${dateKey}`));
  return pickDistinct(ROUND_TIERS.map((tier) => pool.snipeDaily[tier]), rng);
}

/** Duel: like the daily snipe ramp (two major cities, two regional, one town), from any seed. */
export function duelTargets(pool: SnipePool, seed: number): City[] {
  return pickDistinct(ROUND_TIERS.map((tier) => pool.snipeDaily[tier]), mulberry32(seed));
}

export function snipeTargets(pool: SnipePool, difficulty: SnipeDifficulty, seed: number): City[] {
  const list = pool.snipeTiers[difficulty];
  return pickDistinct(ROUND_TIERS.map(() => list), mulberry32(seed));
}

function pickTargets(pool: TargetPool, rng: () => number): City[] {
  return pickDistinct(ROUND_TIERS.map((tier) => pool.targetTiers[tier]), rng);
}

/** One city from each list, never the same city twice. */
function pickDistinct(lists: City[][], rng: () => number): City[] {
  const used = new Set<City>();
  return lists.map((list) => {
    let city: City;
    do city = list[Math.floor(rng() * list.length)];
    while (used.has(city));
    used.add(city);
    return city;
  });
}

/** Local calendar date as YYYY-MM-DD: the daily puzzle turns over at the player's midnight. */
export function todayKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function dailyNumber(dateKey: string): number {
  const days = (Date.parse(dateKey) - Date.parse(DAILY_EPOCH)) / 86_400_000;
  return Math.round(days) + 1;
}

export function msUntilTomorrow(now = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}
