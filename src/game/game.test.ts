import { describe, expect, it } from "vitest";
import { haversineMiles } from "../geo/distance";
import { normalize, searchCities } from "./cities";
import { scoreForDistance, MAX_SCORE } from "./scoring";
import { dailyNumber, dailyTargets, practiceTargets, todayKey, ROUNDS } from "./puzzle";
import { us } from "../regions/us";

const city = (label: string) => {
  const c = us.byLabel.get(label);
  if (!c) throw new Error(`missing ${label}`);
  return c;
};

describe("distance", () => {
  it("NYC to LA is about 2,450 miles", () => {
    const d = haversineMiles(city("New York City, NY"), city("Los Angeles, CA"));
    expect(d).toBeGreaterThan(2400);
    expect(d).toBeLessThan(2500);
  });
  it("is zero for the same place", () => {
    expect(haversineMiles(city("Denver, CO"), city("Denver, CO"))).toBe(0);
  });
});

describe("scoring", () => {
  it("gives max for an exact hit and decays with distance", () => {
    expect(scoreForDistance(0)).toBe(MAX_SCORE);
    expect(scoreForDistance(100)).toBe(4094);
    expect(scoreForDistance(500)).toBe(1839);
    expect(scoreForDistance(3000)).toBeLessThan(15);
  });
});

describe("search", () => {
  const labels = (q: string) => searchCities(us.cities, q).map((c) => c.label);

  it("normalizes punctuation and accents", () => {
    expect(normalize("St. Louis, MO")).toBe("st louis mo");
    expect(normalize("Cañon City")).toBe("canon city");
  });
  it("puts big cities first", () => {
    expect(labels("chi")[0]).toBe("Chicago, IL");
    expect(labels("los a")[0]).toBe("Los Angeles, CA");
  });
  it("matches saint/st and fort/ft either way", () => {
    expect(labels("saint louis")).toContain("St. Louis, MO");
    expect(labels("st louis")).toContain("St. Louis, MO");
    expect(labels("ft worth")).toContain("Fort Worth, TX");
  });
  it("narrows by state with or without a comma", () => {
    expect(labels("springfield, il")[0]).toBe("Springfield, IL");
    expect(labels("portland me")[0]).toBe("Portland, ME");
  });
  it("matches a later word", () => {
    expect(labels("angeles")).toContain("Los Angeles, CA");
  });
});

describe("puzzles", () => {
  it("daily is deterministic and distinct", () => {
    const a = dailyTargets(us, "2026-12-18");
    const b = dailyTargets(us, "2026-12-18");
    expect(a.map((c) => c.label)).toEqual(b.map((c) => c.label));
    expect(new Set(a).size).toBe(ROUNDS);
    expect(dailyTargets(us, "2026-12-19").map((c) => c.label)).not.toEqual(a.map((c) => c.label));
  });
  it("never targets NYC boroughs", () => {
    for (let s = 0; s < 500; s++) {
      for (const c of practiceTargets(us, s)) expect(c.label).not.toMatch(/^(Brooklyn|Queens|Manhattan|The Bronx|Staten Island), NY$/);
    }
  });
  it("numbers dailies from launch day and uses local dates", () => {
    expect(dailyNumber("2026-12-18")).toBe(1);
    expect(dailyNumber("2027-01-01")).toBe(15);
    expect(todayKey(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });
  it("has enough cities in each tier", () => {
    expect(us.targetTiers.easy.length).toBeGreaterThan(50);
    expect(us.targetTiers.medium.length).toBeGreaterThan(200);
    expect(us.targetTiers.hard.length).toBeGreaterThan(400);
  });
});
