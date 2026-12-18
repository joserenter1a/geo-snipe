import { describe, expect, it } from "vitest";
import { us } from "../regions/us";
import { snipeTargets, ROUNDS } from "./puzzle";
import { haversineMiles } from "../geo/distance";

describe("city snipe", () => {
  it("easy pool is major cities without suburbs", () => {
    const labels = us.snipeTiers.easy.map((c) => c.label);
    expect(labels).toContain("Denver, CO");
    expect(labels).toContain("Honolulu, HI");
    expect(labels).not.toContain("Gilbert, AZ");
    expect(labels).not.toContain("Brooklyn, NY");
    expect(labels).not.toContain("Meads, KY");
    expect(us.snipeTiers.easy.length).toBeGreaterThan(100);
  });
  it("extreme covers small towns too", () => {
    expect(us.snipeTiers.extreme.length).toBeGreaterThan(7000);
    expect(us.snipeTiers.extreme.some((c) => c.pop < 6000)).toBe(true);
  });
  it("picks five distinct targets, same seed same game", () => {
    const a = snipeTargets(us, "easy", 42);
    expect(new Set(a).size).toBe(ROUNDS);
    expect(snipeTargets(us, "easy", 42)).toEqual(a);
  });
  it("a shot at a city's map position scores back to that city (incl. Alaska/Hawaii insets)", () => {
    for (const label of ["Denver, CO", "Miami, FL", "Anchorage, AK", "Honolulu, HI", "Seattle, WA"]) {
      const c = us.byLabel.get(label)!;
      const back = us.invert(us.project(c)!)!;
      expect(haversineMiles(c, back)).toBeLessThan(1);
    }
  });
});
