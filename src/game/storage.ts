import type { City } from "./cities";
import { shotCity, type RoundResult, timedOutResult } from "./round";

// Saved after every guess, so reloading mid-game can't be used to redo a round.
const PREFIX = "pindrop:v1";

interface SavedRound {
  target: string;
  guess: string;
  /** Where the guess was: needed for City Snipe, whose shots aren't cities. */
  glat?: number;
  glon?: number;
  miles: number;
  score: number;
  bonus?: number;
  timedOut?: boolean;
}

/** Which daily: Pin Drop ("pin") or City Snipe ("snipe"). */
export type DailyGame = "pin" | "snipe";

function dailyKey(game: DailyGame, regionId: string, dateKey: string) {
  // Pin Drop keeps its original key so saved progress carries over.
  return game === "pin"
    ? `${PREFIX}:daily:${regionId}:${dateKey}`
    : `${PREFIX}:daily-${game}:${regionId}:${dateKey}`;
}

export function saveDaily(game: DailyGame, regionId: string, dateKey: string, results: RoundResult[]) {
  const saved: SavedRound[] = results.map((r) => ({
    target: r.target.label,
    guess: r.guess.label,
    glat: r.guess.lat,
    glon: r.guess.lon,
    miles: r.miles,
    score: r.score,
    ...(r.timedOut && { timedOut: true }),
    ...(r.bonus && { bonus: r.bonus }),
  }));
  try {
    localStorage.setItem(dailyKey(game, regionId, dateKey), JSON.stringify(saved));
  } catch {
    // Private mode or storage full: the game still works, it just won't survive a reload.
  }
}

/** Restores today's rounds. Drops them if they no longer match today's targets (e.g. new city data). */
export function loadDaily(
  game: DailyGame,
  regionId: string,
  dateKey: string,
  targets: City[],
  byLabel: Map<string, City>,
): RoundResult[] {
  try {
    const saved: SavedRound[] = JSON.parse(localStorage.getItem(dailyKey(game, regionId, dateKey)) ?? "[]");
    const results: RoundResult[] = [];
    for (const [i, s] of saved.entries()) {
      if (s.timedOut) {
        if (targets[i]?.label !== s.target) return [];
        results.push(timedOutResult(targets[i]));
        continue;
      }
      const guess =
        game === "snipe" && s.glat !== undefined && s.glon !== undefined
          ? shotCity(s.glat, s.glon)
          : byLabel.get(s.guess);
      if (!guess || targets[i]?.label !== s.target) return [];
      results.push({ target: targets[i], guess, miles: s.miles, score: s.score, ...(s.bonus && { bonus: s.bonus }) });
    }
    return results;
  } catch {
    return [];
  }
}

export function getFlag(name: string): boolean {
  try {
    return localStorage.getItem(`${PREFIX}:${name}`) === "1";
  } catch {
    return false;
  }
}

export function setFlag(name: string) {
  try {
    localStorage.setItem(`${PREFIX}:${name}`, "1");
  } catch {
    /* ignore */
  }
}

export function clearFlag(name: string) {
  try {
    localStorage.removeItem(`${PREFIX}:${name}`);
  } catch {
    /* ignore */
  }
}

export function getNumber(name: string, fallback: number): number {
  try {
    const v = Number(localStorage.getItem(`${PREFIX}:${name}`));
    return Number.isFinite(v) && v > 0 ? v : fallback;
  } catch {
    return fallback;
  }
}

export function setNumber(name: string, value: number) {
  try {
    localStorage.setItem(`${PREFIX}:${name}`, String(value));
  } catch {
    /* ignore */
  }
}

export function getText(name: string): string {
  try {
    return localStorage.getItem(`${PREFIX}:${name}`) ?? "";
  } catch {
    return "";
  }
}

export function setText(name: string, value: string) {
  try {
    localStorage.setItem(`${PREFIX}:${name}`, value);
  } catch {
    /* ignore */
  }
}
