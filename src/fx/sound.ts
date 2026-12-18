// Arcade sound effects synthesized with Web Audio: no audio files to download.
import { getFlag, setFlag, clearFlag } from "../game/storage";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = getFlag("muted");
const listeners = new Set<(m: boolean) => void>();

/** Browsers only allow audio after a user gesture: call this from one (we hook the first tap). */
export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
}

export function isMuted() {
  return muted;
}

export function setMuted(m: boolean) {
  muted = m;
  if (m) setFlag("muted");
  else clearFlag("muted");
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.02);
  listeners.forEach((l) => l(m));
}

export function onMutedChange(l: (m: boolean) => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

interface ToneOpts {
  freq: number;
  to?: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  at?: number;
}

function tone({ freq, to, dur, type = "square", gain = 0.2, at = 0 }: ToneOpts) {
  if (!ctx || !master || muted) return;
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur, from, to, gain = 0.25, at = 0 }: { dur: number; from: number; to: number; gain?: number; at?: number }) {
  if (!ctx || !master || muted) return;
  const t0 = ctx.currentTime + at;
  const len = Math.ceil(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(from, t0);
  filter.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

const NOTE = (semitonesFromA4: number) => 440 * 2 ** (semitonesFromA4 / 12);
const arp = (notes: number[], step: number, opts: Partial<ToneOpts> = {}) =>
  notes.forEach((n, i) => tone({ freq: NOTE(n), dur: step * 2.2, type: "square", gain: 0.12, at: i * step, ...opts }));

let lastTick = 0;

export const sfx = {
  /** Pin falling onto the map. */
  drop() {
    tone({ freq: 1400, to: 300, dur: 0.28, type: "triangle", gain: 0.12 });
    tone({ freq: 140, to: 50, dur: 0.25, type: "sine", gain: 0.5, at: 0.28 });
    noise({ dur: 0.15, from: 400, to: 120, gain: 0.25, at: 0.28 });
  },
  /** Guess launched toward the target. */
  whoosh() {
    noise({ dur: 0.7, from: 300, to: 3000, gain: 0.18 });
  },
  /** Score counter rolling up; pitch climbs with progress (0..1). */
  tick(progress: number) {
    const now = performance.now();
    if (now - lastTick < 45) return;
    lastTick = now;
    tone({ freq: 700 + progress * 900, dur: 0.035, type: "square", gain: 0.05 });
  },
  select() {
    tone({ freq: 880, to: 1320, dur: 0.07, type: "square", gain: 0.08 });
  },
  bullseye() {
    arp([3, 7, 10, 15, 19, 22, 27], 0.06);
    arp([15, 19, 22, 27], 0.09, { type: "triangle", gain: 0.15, at: 0.45 });
    noise({ dur: 0.9, from: 6000, to: 9000, gain: 0.06, at: 0.3 });
  },
  great() {
    arp([3, 7, 10, 15], 0.07);
  },
  good() {
    arp([3, 7, 10], 0.08, { gain: 0.1 });
  },
  meh() {
    arp([3, 1], 0.12, { type: "triangle", gain: 0.15 });
  },
  oof() {
    tone({ freq: 220, to: 160, dur: 0.25, type: "sawtooth", gain: 0.15 });
    tone({ freq: 170, to: 90, dur: 0.5, type: "sawtooth", gain: 0.15, at: 0.25 });
    tone({ freq: 60, to: 35, dur: 0.4, type: "sine", gain: 0.5 });
  },
  /** End-of-game grade reveal. */
  fanfare(big: boolean) {
    const notes = big ? [-9, -5, -2, 3, -2, 3, 7, 15] : [-9, -5, -2, 3];
    arp(notes, 0.11, { type: "square", gain: 0.11 });
    if (big) arp([15, 19, 22, 27], 0.07, { type: "triangle", gain: 0.12, at: notes.length * 0.11 });
  },
  /** Scope raised: bolt click plus a lens zoom whir. */
  scopeIn() {
    noise({ dur: 0.05, from: 4000, to: 2500, gain: 0.25 });
    tone({ freq: 260, to: 820, dur: 0.22, type: "sine", gain: 0.08, at: 0.03 });
  },
  /** Scope lowered without firing. */
  scopeOut() {
    tone({ freq: 700, to: 240, dur: 0.16, type: "sine", gain: 0.07 });
    noise({ dur: 0.04, from: 2500, to: 1800, gain: 0.15, at: 0.12 });
  },
  /** Speed bonus: quick rising zap. */
  bonus() {
    tone({ freq: 880, to: 1760, dur: 0.12, type: "square", gain: 0.1 });
    tone({ freq: 1320, to: 2640, dur: 0.14, type: "square", gain: 0.08, at: 0.08 });
  },
  /** Shot clock in its last seconds. */
  clock(urgent: boolean) {
    tone({ freq: urgent ? 1250 : 950, dur: 0.06, type: "square", gain: urgent ? 0.12 : 0.07 });
  },
  /** Shot clock ran out. */
  buzzer() {
    tone({ freq: 150, dur: 0.6, type: "sawtooth", gain: 0.22 });
    tone({ freq: 113, dur: 0.6, type: "square", gain: 0.12 });
  },
  /** Holding breath: a soft inhale. */
  breathIn() {
    noise({ dur: 0.45, from: 500, to: 1400, gain: 0.07 });
  },
  /** Letting breath go. */
  breathOut() {
    noise({ dur: 0.55, from: 1300, to: 350, gain: 0.06 });
  },
  /** Out of breath: a gasp and a heavy heartbeat. */
  gasp() {
    noise({ dur: 0.25, from: 2200, to: 700, gain: 0.14 });
    tone({ freq: 70, to: 45, dur: 0.14, type: "sine", gain: 0.5, at: 0.25 });
    tone({ freq: 70, to: 45, dur: 0.14, type: "sine", gain: 0.4, at: 0.5 });
  },
  /** Rifle shot: crack, body, low thump, then an echo. */
  shot() {
    noise({ dur: 0.08, from: 5000, to: 1500, gain: 0.9 });
    noise({ dur: 0.45, from: 1800, to: 150, gain: 0.6, at: 0.02 });
    tone({ freq: 150, to: 38, dur: 0.4, type: "sine", gain: 0.8 });
    noise({ dur: 0.7, from: 900, to: 120, gain: 0.12, at: 0.22 });
    noise({ dur: 0.05, from: 3000, to: 2000, gain: 0.18, at: 0.55 });
  },
  /** Duel opponent fired: a distant crack. */
  rivalShot() {
    noise({ dur: 0.06, from: 2600, to: 900, gain: 0.25 });
    noise({ dur: 0.5, from: 700, to: 120, gain: 0.08, at: 0.06 });
  },
  /** New City Snipe target. */
  lockOn() {
    tone({ freq: 1320, dur: 0.06, type: "square", gain: 0.07 });
    tone({ freq: 1320, dur: 0.06, type: "square", gain: 0.07, at: 0.1 });
    tone({ freq: 1760, dur: 0.12, type: "square", gain: 0.08, at: 0.2 });
  },
  stamp() {
    tone({ freq: 90, to: 40, dur: 0.3, type: "sine", gain: 0.6 });
    noise({ dur: 0.2, from: 800, to: 200, gain: 0.3 });
  },
};

export function vibrate(pattern: number | number[]) {
  if (!muted) navigator.vibrate?.(pattern);
}
