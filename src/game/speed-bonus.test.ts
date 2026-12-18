import { describe, expect, it } from "vitest";
import { MAX_SCORE, SPEED_BONUS_MAX, speedBonus } from "./scoring";
import { maxTotal, totalScore, type RoundResult } from "./round";
import { gradeTotal } from "../fx/rating";

const CLOCK = 15000;

describe("speed bonus", () => {
  it("is full for a fast perfect shot, nothing at the buzzer", () => {
    expect(speedBonus(MAX_SCORE, 2000, CLOCK)).toBe(SPEED_BONUS_MAX);
    expect(speedBonus(MAX_SCORE, 3000, CLOCK)).toBe(SPEED_BONUS_MAX);
    expect(speedBonus(MAX_SCORE, CLOCK, CLOCK)).toBe(0);
  });
  it("shrinks steadily as the clock runs", () => {
    expect(speedBonus(MAX_SCORE, 9000, CLOCK)).toBe(500);
    expect(speedBonus(MAX_SCORE, 6000, CLOCK)).toBeGreaterThan(speedBonus(MAX_SCORE, 12000, CLOCK));
  });
  it("barely rewards fast wild shots", () => {
    expect(speedBonus(2000, 1000, CLOCK)).toBe(160);
    expect(speedBonus(300, 1000, CLOCK)).toBe(0);
  });
  it("counts toward the total and is graded out of 30,000 in City Snipe", () => {
    const r = { score: 4500, bonus: 800 } as RoundResult;
    expect(totalScore([r, r])).toBe(10600);
    expect(maxTotal("snipe")).toBe(30000);
    expect(maxTotal("pin")).toBe(25000);
    // Pin Drop grades unchanged; City Snipe scales.
    expect(gradeTotal(22000).letter).toBe("S");
    expect(gradeTotal(21999).letter).toBe("A");
    expect(gradeTotal(22000, 30000).letter).toBe("A");
    expect(gradeTotal(26400, 30000).letter).toBe("S");
  });
});
