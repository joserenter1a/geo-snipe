import { describe, expect, it } from "vitest";
import { world } from "../regions/world";
import { us } from "../regions/us";
import { dailySnipeTargets, dailyTargets, duelTargets, ROUNDS } from "./puzzle";
import { scoreForDistance } from "./scoring";
import { scoreGuess, totalScore } from "./round";
import { botRounds } from "./bot";
import { mulberry32 } from "./random";
import { searchCities } from "./cities";

describe("world region", () => {
  it("has unique labels spelled out with the country", () => {
    expect(world.byLabel.size).toBe(world.cities.length);
    expect(world.byLabel.get("Paris, France")?.admin).toBe("FR");
    expect(world.adminName("JP")).toBe("Japan");
  });

  it("projects cities onto the map and back", () => {
    for (const label of ["Tokyo, Japan", "Sydney, Australia", "Lima, Peru", "Reykjavík, Iceland"]) {
      const c = world.byLabel.get(label)!;
      const p = world.project(c)!;
      expect(p[0]).toBeGreaterThan(0);
      expect(p[0]).toBeLessThan(world.width);
      expect(p[1]).toBeGreaterThan(0);
      expect(p[1]).toBeLessThan(world.height);
      const back = world.invert(p)!;
      expect(back.lat).toBeCloseTo(c.lat, 3);
      expect(back.lon).toBeCloseTo(c.lon, 3);
    }
    // Corners of the map are off the globe: no shot location there.
    expect(world.invert([1, 1])).toBeNull();
  });

  it("has every hero city", () => {
    for (const l of world.heroCities) expect(world.byLabel.has(l), l).toBe(true);
    for (const l of us.heroCities) expect(us.byLabel.has(l), l).toBe(true);
  });

  it("keeps easy rounds to big, well-known cities, spread over many countries", () => {
    const easy = world.targetTiers.easy;
    expect(easy.length).toBeGreaterThan(50);
    expect(new Set(easy.map((c) => c.admin)).size).toBeGreaterThan(40);
    for (const l of ["London, United Kingdom", "Tokyo, Japan", "New York City, United States", "Cairo, Egypt"]) {
      expect(easy.some((c) => c.label === l), l).toBe(true);
    }
  });

  it("builds dailies and duels: five different cities, own seeds per region", () => {
    for (const day of ["2026-12-18", "2027-01-01", "2027-06-30"]) {
      const pin = dailyTargets(world, day);
      const snipe = dailySnipeTargets(world, day);
      expect(new Set(pin).size).toBe(ROUNDS);
      expect(new Set(snipe).size).toBe(ROUNDS);
      expect(pin).toEqual(dailyTargets(world, day));
    }
    expect(new Set(duelTargets(world, 42)).size).toBe(ROUNDS);
  });

  it("finds cities by name, with or without accents", () => {
    expect(searchCities(world.cities, "sao paulo")[0].label).toBe("São Paulo, Brazil");
    expect(searchCities(world.cities, "paris fr")[0].label).toBe("Paris, France");
  });
});

describe("region scale", () => {
  it("stretches scoring so the same relative miss scores the same", () => {
    expect(scoreForDistance(300, 3)).toBe(scoreForDistance(100));
    const paris = world.byLabel.get("Paris, France")!;
    const london = world.byLabel.get("London, United Kingdom")!;
    expect(scoreGuess(paris, london, 3).score).toBeGreaterThan(scoreGuess(paris, london).score);
  });

  it("keeps bots about as strong on the world map", () => {
    const avg = (region: typeof us) => {
      const rng = mulberry32(7);
      let sum = 0;
      for (let g = 0; g < 300; g++) {
        const rounds = botRounds({ name: "x", avatar: "", skill: "marksman" }, duelTargets(region, g), 15000, rng, region.scale);
        sum += totalScore(rounds.map((r) => r.result));
      }
      return sum / 300;
    };
    const [a, b] = [avg(us), avg(world)];
    expect(Math.abs(a - b) / a).toBeLessThan(0.05);
  });
});
