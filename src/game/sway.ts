// Scope sway: while scoped in, the aim drifts in a slow figure-8 (breathing / hand tremor).
// Holding your breath steadies it for a while; running out of breath makes it much worse.
// Pure functions, so the feel can be tuned and tested without the UI.

export const SWAY = {
  /** Sway multiplier while holding breath. */
  STEADY: 0.15,
  /** Sway multiplier while out of breath. */
  EXHAUSTED: 2.2,
  /** How long a full breath can be held. */
  BREATH_SECONDS: 1.25,
  /** Time to refill an empty breath meter. */
  RECOVER_SECONDS: 3,
  /** Shaky penalty after running out of breath. */
  EXHAUST_MS: 1500,
  /** Need this much breath to start holding (so rapid tapping doesn't help). */
  MIN_TO_HOLD: 0.2,
  /** Raising the scope is shaky at first: ×1.5 easing down to ×1 over this long. */
  SETTLE_MS: 700,
  /** Staying scoped in past this starts tiring you out… */
  FATIGUE_AFTER_MS: 4000,
  /** …up to ×FATIGUE_MAX at this point. */
  FATIGUE_FULL_MS: 9000,
  FATIGUE_MAX: 1.8,
  /** How quickly sway eases toward its new level (per second). */
  EASE: 6,
};

export interface Breath {
  /** 0 (empty) to 1 (full). */
  stamina: number;
  holding: boolean;
  /** performance.now() time when the out-of-breath penalty ends. */
  exhaustedUntil: number;
  /** Current sway multiplier (eased). */
  factor: number;
}

export function newBreath(): Breath {
  return { stamina: 1, holding: false, exhaustedUntil: 0, factor: 1.5 };
}

/**
 * Advance the breath simulation by `dt` seconds.
 * `wantHold`: the player is pressing hold-breath. `scopedMs`: time since the scope went up.
 */
export function stepBreath(b: Breath, dt: number, now: number, wantHold: boolean, scopedMs: number): Breath {
  let { stamina, exhaustedUntil } = b;
  const exhausted = now < exhaustedUntil;
  let holding = wantHold && !exhausted && stamina > 0 && (b.holding || stamina >= SWAY.MIN_TO_HOLD);

  if (holding) {
    stamina = Math.max(0, stamina - dt / SWAY.BREATH_SECONDS);
    if (stamina === 0) {
      holding = false;
      exhaustedUntil = now + SWAY.EXHAUST_MS;
    }
  } else if (!exhausted) {
    stamina = Math.min(1, stamina + dt / SWAY.RECOVER_SECONDS);
  }

  const settle = scopedMs < SWAY.SETTLE_MS ? 1 + 0.5 * (1 - scopedMs / SWAY.SETTLE_MS) : 1;
  const tired = clamp01((scopedMs - SWAY.FATIGUE_AFTER_MS) / (SWAY.FATIGUE_FULL_MS - SWAY.FATIGUE_AFTER_MS));
  const fatigue = 1 + (SWAY.FATIGUE_MAX - 1) * tired;
  const target = now < exhaustedUntil ? SWAY.EXHAUSTED : holding ? SWAY.STEADY : settle * fatigue;
  const factor = b.factor + (target - b.factor) * (1 - Math.exp(-dt * SWAY.EASE));

  return { stamina, holding, exhaustedUntil, factor };
}

/** Random phases so each scope-raise drifts differently. */
export function swayPhases(rng: () => number = Math.random): number[] {
  return [0, 1, 2, 3].map(() => rng() * Math.PI * 2);
}

/**
 * Drift at `ms` after raising the scope, as a fraction of full sway (length ≤ ~1), times `factor`.
 * A slow figure-8 (y at twice x's frequency) plus a little faster tremor.
 */
export function swayOffset(ms: number, phases: number[], factor: number): [number, number] {
  const t = ms / 1000;
  const [a, b, c, d] = phases;
  const x = 0.72 * Math.sin(0.95 * t + a) + 0.2 * Math.sin(2.4 * t + b) + 0.08 * Math.sin(7.1 * t + d);
  const y = 0.5 * Math.sin(1.9 * t + 2 * a) + 0.25 * Math.sin(3.2 * t + c) + 0.08 * Math.sin(8.3 * t + b);
  return [x * factor, y * factor];
}

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

// ---------- Aim inertia and movement agitation ----------
// The barrel follows the finger on a slightly bouncy spring: slow, controlled drags track closely,
// fast flicks lag, overshoot and wobble. Fast movement also agitates the shooter, multiplying sway.

export const AIM = {
  /** Spring stiffness (rad/s): higher = barrel catches up faster. */
  OMEGA: 15,
  /** Damping ratio: < 1 overshoots a little after fast moves. */
  ZETA: 0.6,
  /** Finger speed (screen px/s) that counts as calm, controlled movement. */
  CALM_SPEED: 350,
  /** Finger speed at which agitation maxes out. */
  WILD_SPEED: 1800,
  /** How fast agitation builds while moving fast (per second). */
  BUILD: 7,
  /** How fast agitation fades (per second): ~0.45s half-life. */
  DECAY: 1.5,
  /** Sway multiplier at full agitation is 1 + this. */
  SWAY_BOOST: 2,
};

export interface AimMotion {
  pos: [number, number];
  vel: [number, number];
  /** 0 (calm) to 1 (flailing). */
  agitation: number;
}

export function newMotion(at: [number, number]): AimMotion {
  return { pos: [at[0], at[1]], vel: [0, 0], agitation: 0 };
}

/** Move the barrel toward where the finger points, `dt` seconds. Agitation fades. */
export function stepAim(m: AimMotion, target: [number, number], dt: number): AimMotion {
  const w = AIM.OMEGA;
  // Sub-step so long frames stay stable.
  const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / steps;
  let [x, y] = m.pos;
  let [vx, vy] = m.vel;
  for (let i = 0; i < steps; i++) {
    vx += (w * w * (target[0] - x) - 2 * AIM.ZETA * w * vx) * h;
    vy += (w * w * (target[1] - y) - 2 * AIM.ZETA * w * vy) * h;
    x += vx * h;
    y += vy * h;
  }
  return { pos: [x, y], vel: [vx, vy], agitation: m.agitation * Math.exp(-AIM.DECAY * dt) };
}

/** The finger moved at `speed` screen px/s for `dt` seconds: fast movement builds agitation. */
export function agitate(m: AimMotion, speed: number, dt: number): AimMotion {
  const level = Math.min(1, Math.max(0, (speed - AIM.CALM_SPEED) / (AIM.WILD_SPEED - AIM.CALM_SPEED)));
  if (level <= m.agitation) return m;
  return { ...m, agitation: m.agitation + (level - m.agitation) * (1 - Math.exp(-AIM.BUILD * dt)) };
}

/** Sway multiplier from agitation. */
export function agitationSway(agitation: number): number {
  return 1 + AIM.SWAY_BOOST * agitation;
}
