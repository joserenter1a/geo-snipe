import { describe, expect, it } from "vitest";
import { currentStreak, gradeTotal, rateScore } from "./rating";

describe("ratings", () => {
  it("bands scores", () => {
    expect(rateScore(5000).label).toBe("BULLSEYE!");
    expect(rateScore(4600).label).toBe("AMAZING!");
    expect(rateScore(3600).label).toBe("GREAT!");
    expect(rateScore(2500).label).toBe("NICE");
    expect(rateScore(1000).label).toBe("MEH");
    expect(rateScore(100).shake).toBe(true);
  });
  it("grades totals", () => {
    expect(gradeTotal(23000).letter).toBe("S");
    expect(gradeTotal(5882).letter).toBe("D");
  });
  it("counts the streak ending at the latest round", () => {
    expect(currentStreak([4000, 100, 3600, 4900])).toBe(2);
    expect(currentStreak([4000, 100])).toBe(0);
    expect(currentStreak([])).toBe(0);
  });
});
