import { useEffect, useRef } from "react";
import { MAX_SCORE } from "../game/scoring";
import { ROUNDS } from "../game/puzzle";
import { fmt } from "../format";

export function HelpDialog({ open, onClose }: { open: boolean; onClose(): void }) {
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
          Closer is better: an exact hit scores {fmt(MAX_SCORE)}, 100 miles off about 4,100,
          500 miles off about 1,800.
        </li>
        <li>{ROUNDS} cities per game, getting smaller as you go. Chain great guesses for a 🔥 streak.</li>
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
        Map outline from US Census Bureau via us-atlas.
      </p>
      <form method="dialog">
        <button className="primary wide">Let's play</button>
      </form>
    </dialog>
  );
}
