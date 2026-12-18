import type { City } from "./cities";
import { haversineMiles } from "../geo/distance";
import { MAX_SCORE, SPEED_BONUS_MAX, scoreForDistance } from "./scoring";
import { ROUNDS } from "./puzzle";

export interface RoundResult {
  target: City;
  guess: City;
  miles: number;
  score: number;
  /** City Snipe: extra points for shooting fast (on top of score). */
  bonus?: number;
  /** City Snipe: the shot clock ran out before any shot. No guess (guess is a stand-in), 0 points. */
  timedOut?: boolean;
}

/** `scale`: the region's distance multiplier (see Region.scale). */
export function scoreGuess(target: City, guess: City, scale = 1): RoundResult {
  const miles = haversineMiles(target, guess);
  return { target, guess, miles, score: scoreForDistance(miles, scale) };
}

export function totalScore(results: RoundResult[]): number {
  return results.reduce((sum, r) => sum + r.score + (r.bonus ?? 0), 0);
}

/** Where a City Snipe shot landed, as a City so it fits RoundResult and the map markers. */
export function shotCity(lat: number, lon: number): City {
  return { name: "Your shot", admin: "", lat, lon, pop: 0, label: "Your shot", keys: [] };
}

/** A City Snipe round where time ran out without a shot. */
export function timedOutResult(target: City): RoundResult {
  return { target, guess: target, miles: 0, score: 0, timedOut: true };
}

/** Best possible game total: City Snipe adds the speed bonus to every round. */
export function maxTotal(game: "pin" | "snipe"): number {
  return ROUNDS * (MAX_SCORE + (game === "snipe" ? SPEED_BONUS_MAX : 0));
}
