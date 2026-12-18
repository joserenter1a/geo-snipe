import { sfx } from "./sound";

export interface Rating {
  label: string;
  /** CSS class: drives color and how loud the celebration is. */
  tone: "gold" | "great" | "good" | "nice" | "meh" | "bad";
  confetti: number;
  shake: boolean;
  sound(): void;
  vibration: number | number[];
}

/** Score bands match the share emoji: 4500+ 🟩, 3500+ 🟨, 2000+ 🟧. */
export function rateScore(score: number): Rating {
  if (score >= 4900) return { label: "BULLSEYE!", tone: "gold", confetti: 220, shake: false, sound: sfx.bullseye, vibration: [30, 40, 30, 40, 80] };
  if (score >= 4500) return { label: "AMAZING!", tone: "great", confetti: 140, shake: false, sound: sfx.great, vibration: [30, 40, 60] };
  if (score >= 3500) return { label: "GREAT!", tone: "good", confetti: 70, shake: false, sound: sfx.great, vibration: 40 };
  if (score >= 2000) return { label: "NICE", tone: "nice", confetti: 0, shake: false, sound: sfx.good, vibration: 25 };
  if (score >= 800) return { label: "MEH", tone: "meh", confetti: 0, shake: false, sound: sfx.meh, vibration: 0 };
  return { label: "OOF", tone: "bad", confetti: 0, shake: true, sound: sfx.oof, vibration: [80, 40, 120] };
}

export interface Grade {
  letter: "S" | "A" | "B" | "C" | "D";
  blurb: string;
  confetti: number;
}

/** Grade a game total as a share of the best possible (Pin Drop: 25,000; City Snipe: 30,000 with speed bonuses). */
export function gradeTotal(total: number, max = 25000): Grade {
  const pct = total / max;
  if (pct >= 0.88) return { letter: "S", blurb: "Human GPS", confetti: 320 };
  if (pct >= 0.72) return { letter: "A", blurb: "Map wizard", confetti: 200 };
  if (pct >= 0.52) return { letter: "B", blurb: "Solid navigator", confetti: 90 };
  if (pct >= 0.32) return { letter: "C", blurb: "Road-trip ready", confetti: 0 };
  return { letter: "D", blurb: "Recalculating…", confetti: 0 };
}

/** Rounds in a row (ending now) scoring 3500+. */
export function currentStreak(scores: number[]): number {
  let n = 0;
  for (let i = scores.length - 1; i >= 0 && scores[i] >= 3500; i--) n++;
  return n;
}
