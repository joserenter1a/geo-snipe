import { useEffect, useRef } from "react";
import { MAX_SCORE, scoreForDistance } from "../game/scoring";
import { ROUNDS } from "../game/puzzle";
import { fmt } from "../format";

/** `scale`: the current map's distance multiplier (scores are spelled out for that map). */
export function HelpDialog({ open, onClose, scale = 1 }: { open: boolean; onClose(): void; scale?: number }) {
  const [near, far] = [100 * scale, 500 * scale];
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} className="help" onClose={onClose}>
      <h2>How to play</h2>
      <ul>
        <li>A pin drops somewhere on a blank map. Pinch or scroll to zoom in.</li>
        <li>Name the city you think it is. You get <strong>one guess</strong>.</li>
        <li>
          Closer is better: an exact hit scores {fmt(MAX_SCORE)}, {fmt(near)} miles off about{" "}
          {fmt(Math.round(scoreForDistance(near, scale) / 100) * 100)}, {fmt(far)} miles off about{" "}
          {fmt(Math.round(scoreForDistance(far, scale) / 100) * 100)}.
          {scale > 1 && " (The Global map is bigger, so misses count for less.)"}
        </li>
        <li>{ROUNDS} cities per game, getting smaller as you go. Chain great guesses for a 🔥 streak.</li>
        <li>Pick <strong>🌍 Global</strong> or <strong>🇺🇸 US</strong> at the top of the menu: every mode works on both maps.</li>
        <li><strong>Daily</strong> is the same for everyone and resets at midnight. <strong>Practice</strong> is unlimited.</li>
        <li>
          <strong>City Snipe</strong> flips it: we name a city, you hold on the map to aim through a scope and
          release to fire. The scope sways with your breathing: hold your breath (🫁 button, or Shift) to steady
          it, but not for too long. Each shot has a clock (15s, 20s on Extreme): if it runs out while you're scoped in, the rifle fires itself; if not, the round scores 0. Fire fast for a ⚡ speed bonus of up to +1,000 (scaled by accuracy). <strong>Duel</strong> pits you against an opponent over five cities: highest total wins. <strong>Daily Snipe</strong> is five cities for everyone, from big cities down to a town.
        </li>
      </ul>
      <p className="muted small">
        City data ©{" "}
        <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a>, CC BY 4.0.
        US map outline from US Census Bureau via us-atlas; world map from Natural Earth via world-atlas.
      </p>
      <form method="dialog">
        <button className="primary wide">Let's play</button>
      </form>
    </dialog>
  );
}
