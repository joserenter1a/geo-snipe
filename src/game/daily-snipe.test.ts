import { beforeEach, describe, expect, it } from "vitest";
import { us } from "../regions/us";
import { dailySnipeTargets, dailyTargets, ROUNDS } from "./puzzle";
import { scoreGuess, shotCity, timedOutResult } from "./round";
import { loadDaily, saveDaily } from "./storage";

// Minimal in-memory localStorage for the storage round-trip.
beforeEach(() => {
  const store = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  } as unknown as Storage;
});

describe("daily city snipe", () => {
  it("is the same all day, different from Pin Drop's daily and from tomorrow", () => {
    const a = dailySnipeTargets(us, "2026-12-18").map((c) => c.label);
    expect(dailySnipeTargets(us, "2026-12-18").map((c) => c.label)).toEqual(a);
    expect(new Set(a).size).toBe(ROUNDS);
    expect(a).not.toEqual(dailyTargets(us, "2026-12-18").map((c) => c.label));
    expect(a).not.toEqual(dailySnipeTargets(us, "2026-12-19").map((c) => c.label));
  });
  it("ramps from major cities to a town", () => {
    for (const day of ["2026-12-18", "2027-01-01", "2027-03-15"]) {
      const [a, b, c, d, e] = dailySnipeTargets(us, day);
      expect(Math.min(a.pop, b.pop)).toBeGreaterThanOrEqual(150_000);
      for (const mid of [c, d]) expect(mid.pop).toBeGreaterThanOrEqual(60_000);
      expect(e.pop).toBeLessThan(60_000);
      expect(e.pop).toBeGreaterThanOrEqual(25_000);
    }
  });
  it("saves and restores shots (which aren't cities) separately from Pin Drop", () => {
    const targets = dailySnipeTargets(us, "2026-12-18");
    const shot = scoreGuess(targets[0], shotCity(targets[0].lat + 0.3, targets[0].lon - 0.2));
    saveDaily("snipe", "us", "2026-12-18", [shot]);
    const back = loadDaily("snipe", "us", "2026-12-18", targets, us.byLabel);
    expect(back).toHaveLength(1);
    expect(back[0].guess.lat).toBeCloseTo(shot.guess.lat);
    expect(back[0].score).toBe(shot.score);
    expect(loadDaily("pin", "us", "2026-12-18", dailyTargets(us, "2026-12-18"), us.byLabel)).toEqual([]);
  });

  it("remembers rounds where the shot clock ran out", () => {
    const targets = dailySnipeTargets(us, "2026-12-18");
    const shot = scoreGuess(targets[0], shotCity(targets[0].lat, targets[0].lon));
    saveDaily("snipe", "us", "2026-12-18", [shot, timedOutResult(targets[1])]);
    const back = loadDaily("snipe", "us", "2026-12-18", targets, us.byLabel);
    expect(back).toHaveLength(2);
    expect(back[0].timedOut).toBeUndefined();
    expect(back[1]).toMatchObject({ timedOut: true, score: 0, target: targets[1] });
  });
});
