export const MAX_SCORE = 5000;
/**
 * Score falls to ~37% of max at this distance: 100 mi ≈ 4,094, 500 mi ≈ 1,839, 1,000 mi ≈ 677.
 * That's on the US map; bigger maps stretch it by their region's `scale`.
 */
export const DISTANCE_SCALE_MILES = 500;

/** `scale`: the region's distance multiplier (US 1, Global 3). */
export function scoreForDistance(miles: number, scale = 1): number {
  return Math.round(MAX_SCORE * Math.exp(-miles / (DISTANCE_SCALE_MILES * scale)));
}

/** Emoji square for the share text. */
export function scoreEmoji(score: number): string {
  if (score >= 4500) return "🟩";
  if (score >= 3500) return "🟨";
  if (score >= 2000) return "🟧";
  return "🟥";
}

/** City Snipe speed bonus: up to this much extra per round for a fast, accurate shot. */
export const SPEED_BONUS_MAX = 1000;
/** Shots fired within this long of the round starting get the full speed part. */
export const SPEED_FULL_MS = 3000;

/**
 * Bonus for shooting fast. Speed: full within the first SPEED_FULL_MS, falling to 0 when the clock
 * runs out. Multiplied by accuracy squared, so wild fast shots earn almost nothing
 * (BULLSEYE ≈ ×1, AMAZING ≈ ×0.8, NICE ≈ ×0.16). Rounded to tens.
 */
export function speedBonus(score: number, elapsedMs: number, clockMs: number): number {
  const speed = Math.min(1, Math.max(0, (clockMs - elapsedMs) / (clockMs - SPEED_FULL_MS)));
  const accuracy = (score / MAX_SCORE) ** 2;
  return Math.round((SPEED_BONUS_MAX * speed * accuracy) / 10) * 10;
}
