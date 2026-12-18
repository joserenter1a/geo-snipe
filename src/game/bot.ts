// Duel opponents: bots with a skill level that roll their shots with RNG.
// Stand-ins until duels are against real players.
import type { City } from "./cities";
import { ROUND_TIERS, ROUNDS, type Tier } from "./puzzle";
import { scoreGuess, shotCity, timedOutResult, type RoundResult } from "./round";
import { speedBonus } from "./scoring";

export type BotSkill = "rookie" | "marksman" | "elite" | "legend";

export interface SkillInfo {
  label: string;
  stars: number;
  /** Typical miss, in miles, on a major city (log-normal around this). */
  missMiles: number;
  /** Spread of misses (log-normal sigma): higher = more erratic. */
  spread: number;
  /** Typical time to fire, seconds. */
  shotSeconds: number;
  /** Chance of running out the clock in a round. */
  timeoutChance: number;
  /** How often this skill shows up when finding an opponent. */
  weight: number;
}

export const BOT_SKILLS: Record<BotSkill, SkillInfo> = {
  rookie: { label: "Rookie", stars: 1, missMiles: 130, spread: 0.8, shotSeconds: 9.5, timeoutChance: 0.07, weight: 0.3 },
  marksman: { label: "Marksman", stars: 2, missMiles: 55, spread: 0.7, shotSeconds: 7.5, timeoutChance: 0.03, weight: 0.35 },
  elite: { label: "Elite", stars: 3, missMiles: 22, spread: 0.6, shotSeconds: 5.5, timeoutChance: 0.01, weight: 0.25 },
  legend: { label: "Legend", stars: 4, missMiles: 9, spread: 0.5, shotSeconds: 4, timeoutChance: 0, weight: 0.1 },
};

/** Smaller cities are harder for bots too. */
const TIER_MISS: Record<Tier, number> = { easy: 1, medium: 1.5, hard: 2.2 };

export interface Bot {
  name: string;
  avatar: string;
  skill: BotSkill;
}

export interface BotRound {
  result: RoundResult;
  /** When the bot fired, ms into the round; null if it ran out the clock. */
  firedMs: number | null;
}

const NAME_A = [
  "Dusty", "Lone", "Silent", "Prairie", "Rusty", "Sierra", "Coyote", "Bayou", "Granite", "Mesa",
  "Cactus", "Rogue", "Nova", "Maple", "Delta", "Ozark", "Tundra", "Canyon", "Gulf", "Pine",
];
const NAME_B = ["Hawk", "Ranger", "Fox", "Wolf", "Shot", "Eagle", "Viper", "Jack", "Scout", "Bandit", "Comet", "Raven", "Ace", "Drifter"];
const AVATARS = ["🦅", "🐺", "🦊", "🤠", "🐻", "🦉", "🐍", "🦬", "🐗", "🦂", "🐊", "🦌"];

const pick = <T,>(list: T[], rng: () => number) => list[Math.floor(rng() * list.length)];

export function randomBotName(rng: () => number = Math.random): string {
  const name = pick(NAME_A, rng) + pick(NAME_B, rng);
  return rng() < 0.45 ? `${name}${Math.floor(rng() * 99) + 1}` : name;
}

export function randomBot(rng: () => number = Math.random, avoidName?: string): Bot {
  let name: string;
  do name = randomBotName(rng);
  while (name.toLowerCase() === avoidName?.toLowerCase());
  let r = rng();
  let skill: BotSkill = "rookie";
  for (const [s, info] of Object.entries(BOT_SKILLS) as [BotSkill, SkillInfo][]) {
    skill = s;
    if ((r -= info.weight) < 0) break;
  }
  return { name, avatar: pick(AVATARS, rng), skill };
}

/**
 * Roll the bot's shots for a whole duel. `scale`: the region's distance multiplier, so bots miss
 * by proportionally more on bigger maps (and score the same as on the US map).
 */
export function botRounds(bot: Bot, targets: City[], clockMs: number, rng: () => number = Math.random, scale = 1): BotRound[] {
  return targets.slice(0, ROUNDS).map((target, i) => botShot(bot, target, ROUND_TIERS[i], clockMs, rng, scale));
}

export function botShot(bot: Bot, target: City, tier: Tier, clockMs: number, rng: () => number, scale = 1): BotRound {
  const s = BOT_SKILLS[bot.skill];
  if (rng() < s.timeoutChance) return { result: timedOutResult(target), firedMs: null };
  const miles = s.missMiles * scale * TIER_MISS[tier] * Math.exp(s.spread * gaussian(rng));
  const [lat, lon] = destination(target.lat, target.lon, rng() * 360, miles);
  const result = scoreGuess(target, shotCity(lat, lon), scale);
  const firedMs = Math.min(clockMs - 400, Math.max(2200, s.shotSeconds * 1000 * Math.exp(0.3 * gaussian(rng))));
  const bonus = speedBonus(result.score, firedMs, clockMs);
  if (bonus) result.bonus = bonus;
  return { result, firedMs };
}

/** Point `miles` from (lat, lon) along `bearing` degrees (great circle). */
export function destination(lat: number, lon: number, bearing: number, miles: number): [number, number] {
  const R = 3958.8;
  const rad = Math.PI / 180;
  const d = miles / R;
  const φ1 = lat * rad;
  const λ1 = lon * rad;
  const θ = bearing * rad;
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(d) + Math.cos(φ1) * Math.sin(d) * Math.cos(θ));
  const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(d) * Math.cos(φ1), Math.cos(d) - Math.sin(φ1) * Math.sin(φ2));
  return [φ2 / rad, λ2 / rad];
}

/** Standard normal sample (Box–Muller). */
function gaussian(rng: () => number): number {
  const u = Math.max(1e-9, rng());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}
