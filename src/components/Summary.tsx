import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { RoundResult } from "../game/round";
import { totalScore } from "../game/round";
import { MAX_SCORE, scoreEmoji } from "../game/scoring";
import { ROUNDS, msUntilTomorrow } from "../game/puzzle";
import { fmt, fmtMiles } from "../format";
import { gradeTotal, rateScore } from "../fx/rating";
import { sfx, vibrate } from "../fx/sound";
import { confetti, confettiFrom } from "../fx/confetti";
import { useCountUp } from "../fx/useCountUp";
import { shareResult, type ShareOutcome } from "../share";

interface Props {
  results: RoundResult[];
  /** Shown above the total, e.g. "Daily #12" or "City Snipe · Extreme". */
  title: string;
  /** Second line of each round row, before the distance. */
  describe(r: RoundResult): string;
  /** Daily puzzles get a Share button and a countdown to the next one. `title` heads the share text. */
  share?: { title: string } | false | null;
  /** Best possible total (defaults to Pin Drop's 25,000). */
  max?: number;
  actions?: ReactNode;
}

/** Rows slide in first, then the total rolls up, then the grade stamps down. */
const ROWS_MS = 300 + ROUNDS * 120;

export function Summary({ results, title, describe, share: daily, actions, max = MAX_SCORE * ROUNDS }: Props) {
  const total = totalScore(results);
  const grade = gradeTotal(total, max);
  const bonus = results.reduce((sum, r) => sum + (r.bonus ?? 0), 0);
  const [shared, setShared] = useState<{ outcome: ShareOutcome; text: string } | null>(null);
  const [stamped, setStamped] = useState(false);
  const gradeRef = useRef<HTMLDivElement>(null);

  const shown = useCountUp(total, {
    fromZero: true,
    delay: ROWS_MS,
    duration: 1400,
    onTick: sfx.tick,
    onDone: () => setStamped(true),
  });

  useEffect(() => {
    if (!stamped) return;
    sfx.stamp();
    sfx.fanfare(grade.letter === "S" || grade.letter === "A");
    vibrate([40, 30, 90]);
    confettiFrom(gradeRef.current, Math.round(grade.confetti / 2));
    confetti({ x: 0, y: 0, count: grade.confetti, rain: true });
    // Fire once when the counter finishes.
  }, [stamped]);

  async function share() {
    if (!daily) return;
    const text = [
      `${daily.title}: ${fmt(total)} / ${fmt(max)} (${grade.letter})` + (bonus ? ` ⚡${fmt(bonus)}` : ""),
      results.map((r) => scoreEmoji(r.score)).join(""),
      location.href,
    ].join("\n");
    const outcome = await shareResult(text);
    if (outcome !== "cancelled") setShared({ outcome, text });
  }

  return (
    <div className="summary">
      <div className="summary-head">
        <div className="summary-total">
          <span className="muted">{title}</span>
          <strong>{fmt(shown)}</strong>
          <span className="muted">of {fmt(max)}{bonus > 0 && <span className="bonus-note"> · ⚡ {fmt(bonus)} speed</span>}</span>
        </div>
        <div ref={gradeRef} className={`grade grade-${grade.letter}${stamped ? " stamped" : ""}`}>
          {stamped && (
            <>
              <span className="grade-letter">{grade.letter}</span>
              <span className="grade-blurb">{grade.blurb}</span>
            </>
          )}
        </div>
      </div>
      <ol className="rounds">
        {results.map((r, i) => (
          <li key={i} style={{ "--i": i } as CSSProperties} className={`tone-${rateScore(r.score).tone}`}>
            <span aria-hidden>{scoreEmoji(r.score)}</span>
            <span className="round-city">
              {r.target.label}
              <small>{r.timedOut ? describe(r) : `${describe(r)} · ${fmtMiles(r.miles)}`}</small>
            </span>
            <span className="round-score">
              {fmt(r.score)}
              {!!r.bonus && <small className="round-bonus">⚡+{fmt(r.bonus)}</small>}
            </span>
          </li>
        ))}
      </ol>
      {daily && (
        <>
          <button className="primary wide" onClick={share}>
            {shared?.outcome === "copied" ? "Copied! Paste it anywhere" : shared?.outcome === "shared" ? "Shared!" : "Share result"}
          </button>
          {shared?.outcome === "manual" && (
            <div className="share-manual">
              <p className="small">Copying isn't available here. Select and copy your result:</p>
              <textarea readOnly value={shared.text} rows={3} onFocus={(e) => e.currentTarget.select()} autoFocus />
            </div>
          )}
          <p className="muted center">Next daily in <Countdown /></p>
        </>
      )}
      {actions}
    </div>
  );
}

function Countdown() {
  const [ms, setMs] = useState(msUntilTomorrow);
  useEffect(() => {
    const id = setInterval(() => setMs(msUntilTomorrow()), 30_000);
    return () => clearInterval(id);
  }, []);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return <>{h}h {m}m</>;
}
