import { describe, expect, it } from "vitest";
import {
  AIM,
  SWAY,
  agitate,
  agitationSway,
  newBreath,
  newMotion,
  stepAim,
  stepBreath,
  swayOffset,
  swayPhases,
  type AimMotion,
  type Breath,
} from "./sway";

/** Run the simulation at 60fps for `seconds`. */
function run(b: Breath, seconds: number, wantHold: boolean, start = 0, scopedFrom = 1000) {
  let now = start;
  for (let i = 0; i < seconds * 60; i++) {
    now += 1000 / 60;
    b = stepBreath(b, 1 / 60, now, wantHold, scopedFrom + now - start);
  }
  return { b, now };
}

describe("scope sway", () => {
  it("never drifts much past full sway", () => {
    const phases = swayPhases();
    for (let ms = 0; ms < 20000; ms += 37) {
      const [x, y] = swayOffset(ms, phases, 1);
      expect(Math.hypot(x, y)).toBeLessThan(1.15);
    }
  });
  it("settles down after the scope goes up", () => {
    const { b } = run(newBreath(), 1.5, false, 0, 0);
    expect(b.factor).toBeCloseTo(1, 1);
  });
  it("holding breath steadies the aim and drains the meter", () => {
    const held = SWAY.BREATH_SECONDS * 0.7;
    const { b } = run(newBreath(), held, true);
    expect(b.holding).toBe(true);
    expect(b.factor).toBeLessThan(0.3);
    expect(b.stamina).toBeCloseTo(1 - held / SWAY.BREATH_SECONDS, 1);
  });
  it("holding too long runs out of breath: very shaky, can't hold again until it passes", () => {
    let { b, now } = run(newBreath(), SWAY.BREATH_SECONDS + 0.3, true);
    expect(b.holding).toBe(false);
    expect(now < b.exhaustedUntil).toBe(true);
    ({ b, now } = run(b, 0.8, true, now));
    expect(b.holding).toBe(false);
    expect(b.factor).toBeGreaterThan(1.8);
  });
  it("breath refills when not holding", () => {
    let { b, now } = run(newBreath(), SWAY.BREATH_SECONDS * 0.8, true);
    ({ b } = run(b, SWAY.RECOVER_SECONDS, false, now));
    expect(b.stamina).toBe(1);
  });
  it("staying scoped in too long gets tiring", () => {
    const { b } = run(newBreath(), 1, false, 0, SWAY.FATIGUE_FULL_MS);
    expect(b.factor).toBeGreaterThan(SWAY.FATIGUE_MAX - 0.15);
  });
});

describe("aim inertia", () => {
  /** Finger moves from 0 to `dist` along x at `speed` units/s, then stops; returns max overshoot and final error. */
  function drag(dist: number, speed: number) {
    let m: AimMotion = newMotion([0, 0]);
    let finger = 0;
    let overshoot = 0;
    let maxLag = 0;
    for (let t = 0; t < dist / speed + 1.5; t += 1 / 60) {
      finger = Math.min(dist, finger + speed / 60);
      m = stepAim(m, [finger, 0], 1 / 60);
      overshoot = Math.max(overshoot, m.pos[0] - dist);
      maxLag = Math.max(maxLag, finger - m.pos[0]);
    }
    return { overshoot, maxLag, error: Math.abs(m.pos[0] - dist) };
  }
  it("slow drags track closely and settle without wobble", () => {
    const r = drag(20, 15);
    expect(r.maxLag).toBeLessThan(1.5);
    expect(r.overshoot).toBeLessThan(0.3);
    expect(r.error).toBeLessThan(0.01);
  });
  it("fast flicks lag and overshoot, then settle", () => {
    const r = drag(20, 400);
    expect(r.maxLag).toBeGreaterThan(5);
    expect(r.overshoot).toBeGreaterThan(1);
    expect(r.error).toBeLessThan(0.01);
  });
  it("fast finger movement agitates, calm movement doesn't, and it fades", () => {
    let m = newMotion([0, 0]);
    for (let i = 0; i < 20; i++) m = agitate(m, AIM.CALM_SPEED - 50, 1 / 60);
    expect(m.agitation).toBe(0);
    for (let i = 0; i < 20; i++) m = agitate(m, AIM.WILD_SPEED * 1.5, 1 / 60);
    expect(m.agitation).toBeGreaterThan(0.85);
    expect(agitationSway(m.agitation)).toBeGreaterThan(2.7);
    for (let i = 0; i < 90; i++) m = stepAim(m, [0, 0], 1 / 60);
    expect(m.agitation).toBeLessThan(0.25);
  });
});
