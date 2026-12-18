// City Snipe tuning shared by every snipe mode (and duels).

/**
 * How far the scope drifts (miles) in each mode. Unsteadied sway at its widest costs a
 * BULLSEYE (AMAZING instead); holding your breath shrinks it to a few miles.
 */
export const SWAY_MILES = { easy: 20, daily: 28, extreme: 50 };

/** Seconds per shot. Extreme gets longer: finding a small town takes more searching. */
export const SHOT_CLOCK = { easy: 15, daily: 15, extreme: 20 };
