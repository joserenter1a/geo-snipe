import { useEffect, useRef, type ReactNode } from "react";
import { ROUNDS } from "../game/puzzle";
import { totalScore, type RoundResult } from "../game/round";
import { MAX_SCORE } from "../game/scoring";
import { fmt } from "../format";
import { currentStreak, rateScore } from "../fx/rating";
import { sfx, vibrate } from "../fx/sound";
import { confettiFrom, shake } from "../fx/confetti";
import { useCountUp } from "../fx/useCountUp";

// Pieces shared by Pin Drop and City Snipe rounds.

/** When the guess line reaches the target. Map CSS uses the same timing (see .impact). */
export const IMPACT_MS = 850;

export function StatusBar({ results, playing }: { results: RoundResult[]; playing: boolean }) {
  // The total waits for the impact so it climbs together with the round score.
  const shown = useCountUp(totalScore(results), { duration: 900, delay: playing ? 0 : IMPACT_MS });
  const streak = currentStreak(results.map((r) => r.score));
  const round = playing ? results.length + 1 : results.length;
  return (
    <div className="status">
      <span className="round-dots" aria-label={`Round ${round} of ${ROUNDS}`}>
        {Array.from({ length: ROUNDS }, (_, i) => (
          <i
            key={i}
            className={
              i < results.length
                ? `done tone-${rateScore(results[i].score).tone}`
                : i === results.length && playing
                  ? "current"
                  : undefined
            }
          />
        ))}
      </span>
      {streak >= 2 && playing && <span className="streak">🔥 {streak} in a row</span>}
      <span className="total-pts">{fmt(shown)} pts</span>
    </div>
  );
}

/** Rating slam, score roll-up and celebration for one finished round. */
export function Reveal({ result, streak, isLast, onNext, children, extra }: {
  result: RoundResult;
  streak: number;
  isLast: boolean;
  onNext(): void;
  /** The sentence explaining what happened; gets the rolling miles counter. */
  children(miles: ReactNode): ReactNode;
  /** Shown under the sentence (e.g. the duel opponent's round). */
  extra?: ReactNode;
}) {
  const rating = rateScore(result.score);
  const scoreRef = useRef<HTMLDivElement>(null);
  const miles = useCountUp(Math.round(result.miles), { fromZero: true, duration: 650, delay: 200 });
  const score = useCountUp(result.score, {
    fromZero: true,
    duration: 900,
    delay: IMPACT_MS,
    onTick: sfx.tick,
  });

  useEffect(() => {
    const id = setTimeout(() => {
      rating.sound();
      vibrate(rating.vibration);
      confettiFrom(scoreRef.current, rating.confetti);
      if (rating.shake) shake(12);
    }, IMPACT_MS);
    return () => clearTimeout(id);
    // Once per round: Reveal is keyed by round, and the counters re-render it every frame.
  }, []);

  const milesText = <strong className="miles">{result.miles < 1 ? "<1 mi" : `${fmt(miles)} mi`}</strong>;

  return (
    <div className={`reveal tone-${rating.tone}`}>
      <div className="reveal-top">
        <div className="rating">{result.timedOut ? "TIME'S UP!" : rating.label}</div>
        {streak >= 2 && <div className="streak pop">🔥 {streak} in a row</div>}
      </div>
      <div className="reveal-score" ref={scoreRef}>
        <strong>+{fmt(score)}</strong>
        <span className="muted"> / {fmt(MAX_SCORE)}</span>
      </div>
      {!!result.bonus && <SpeedBonus bonus={result.bonus} />}
      <p>{children(milesText)}</p>
      {extra}
      <button className="primary wide next" autoFocus onClick={onNext}>
        {isLast ? "See results" : "Next city"}
      </button>
    </div>
  );
}

/** "⚡ SPEED BONUS +640" slams in after the round score has rolled up. */
function SpeedBonus({ bonus }: { bonus: number }) {
  const delay = IMPACT_MS + 1000;
  const shown = useCountUp(bonus, { fromZero: true, duration: 450, delay });
  useEffect(() => {
    const id = setTimeout(() => {
      sfx.bonus();
      vibrate(20);
    }, delay);
    return () => clearTimeout(id);
  }, []);
  return (
    <div className="speed-bonus" style={{ animationDelay: `${delay}ms` }}>
      ⚡ SPEED BONUS <strong>+{fmt(shown)}</strong>
    </div>
  );
}
