import { describe, expect, it } from "vitest";
import { us } from "../regions/us";
import { BOT_SKILLS, botRounds, destination, randomBot, type BotSkill } from "./bot";
import { duelTargets } from "./puzzle";
import { haversineMiles } from "../geo/distance";
import { mulberry32 } from "./random";
import { totalScore } from "./round";

describe("duel bots", () => {
  it("destination() lands the right distance away", () => {
    const [lat, lon] = destination(39.74, -104.99, 73, 250);
    expect(haversineMiles({ lat: 39.74, lon: -104.99 }, { lat, lon })).toBeCloseTo(250, 0);
  });

  it("better skills score higher on average", () => {
    const rng = mulberry32(42);
    const avg: Record<string, number> = {};
    for (const skill of Object.keys(BOT_SKILLS) as BotSkill[]) {
      let sum = 0;
      for (let g = 0; g < 300; g++) {
        const targets = duelTargets(us, g);
        sum += totalScore(botRounds({ name: "x", avatar: "", skill }, targets, 15000, rng).map((r) => r.result));
      }
      avg[skill] = Math.round(sum / 300);
    }
    console.log("average duel totals:", avg);
    expect(avg.rookie).toBeLessThan(avg.marksman);
    expect(avg.marksman).toBeLessThan(avg.elite);
    expect(avg.elite).toBeLessThan(avg.legend);
    expect(avg.legend).toBeLessThan(30000);
  });

  it("fires within the clock, or times out", () => {
    const rng = mulberry32(7);
    for (let g = 0; g < 50; g++) {
      for (const r of botRounds({ name: "x", avatar: "", skill: "rookie" }, duelTargets(us, g), 15000, rng)) {
        if (r.firedMs === null) expect(r.result.timedOut).toBe(true);
        else expect(r.firedMs).toBeGreaterThan(2000), expect(r.firedMs).toBeLessThan(15000);
      }
    }
  });

  it("never takes the player's name", () => {
    const rng = mulberry32(1);
    for (let i = 0; i < 200; i++) expect(randomBot(rng, "DustyHawk").name).not.toBe("DustyHawk");
  });
});
