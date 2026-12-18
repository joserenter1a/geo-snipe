import { useEffect, useRef, useState } from "react";
import type { Region } from "../regions/types";
import type { City } from "../game/cities";
import { ROUNDS, dailyNumber, type SnipeDifficulty } from "../game/puzzle";
import { APP_NAME } from "../config";
import { maxTotal, scoreGuess, shotCity, timedOutResult, type RoundResult } from "../game/round";
import { speedBonus } from "../game/scoring";
import { SHOT_CLOCK, SWAY_MILES } from "../game/snipe-settings";
import { currentStreak, rateScore } from "../fx/rating";
import { sfx, vibrate } from "../fx/sound";
import { MapView, type MapFocus, type MapMarker } from "./MapView";
import { Summary } from "./Summary";
import { Reveal, StatusBar } from "./RoundUi";
import { DuelRoundLine, DuelScoreboard, DuelSummary, type DuelInfo } from "./DuelUi";
import type { Bot } from "../game/bot";

type Phase = "aiming" | "reveal" | "summary";

export const DIFFICULTY_LABEL: Record<SnipeDifficulty, string> = { easy: "Easy", extreme: "Extreme" };

export { SHOT_CLOCK, SWAY_MILES } from "../game/snipe-settings";
/** The clock ticks audibly (and turns red) for the last this-many seconds. */
const HURRY_SECONDS = 5;

interface Props {
  region: Region;
  /** Unlimited play at a difficulty, the daily puzzle for a date, or a duel. */
  game: { difficulty: SnipeDifficulty } | { dateKey: string } | { duel: DuelInfo };
  targets: City[];
  initialResults: RoundResult[];
  onResults(results: RoundResult[]): void;
  onPlayAgain?(): void;
  onChangeDifficulty?(): void;
}

/** City Snipe: the game names a city, the player shoots where it is on the blank map. */
export function SnipeGame({ region, game, targets, initialResults, onResults, onPlayAgain, onChangeDifficulty }: Props) {
  const daily = "dateKey" in game ? game : null;
  const duel = "duel" in game ? game.duel : null;
  const modeLabel = daily
    ? `Daily #${dailyNumber(daily.dateKey)}`
    : duel
      ? `vs ${duel.bot.name}`
      : DIFFICULTY_LABEL[(game as { difficulty: SnipeDifficulty }).difficulty];
  const [results, setResults] = useState(initialResults);
  const [phase, setPhase] = useState<Phase>(initialResults.length >= ROUNDS ? "summary" : "aiming");
  const last = results[results.length - 1];
  const target = targets[results.length];
  // Duels play with the daily's sway and clock.
  const mode = daily || duel ? "daily" : (game as { difficulty: SnipeDifficulty }).difficulty;
  const clockSeconds = SHOT_CLOCK[mode];
  // Each round's deadline is tagged with its round, so a new round never sees the last one's expired clock.
  const [clock, setClock] = useState<{ round: number; deadline: number } | null>(null);
  const deadline = phase === "aiming" && clock?.round === results.length ? clock.deadline : 0;

  useEffect(() => {
    if (phase !== "aiming") return;
    sfx.lockOn();
    setClock({ round: results.length, deadline: performance.now() + clockSeconds * 1000 });
  }, [phase, results.length]);

  function timeUp() {
    sfx.buzzer();
    const next = [...results, timedOutResult(target)];
    setResults(next);
    onResults(next);
    setPhase("reveal");
  }

  function shoot(at: { lat: number; lon: number }, firedAt: number) {
    const result = scoreGuess(target, shotCity(at.lat, at.lon), region.scale);
    const clockMs = clockSeconds * 1000;
    const elapsed = clockMs - (deadline - firedAt);
    // Auto-fire at the buzzer earns nothing for speed.
    const bonus = firedAt >= deadline ? 0 : speedBonus(result.score, elapsed, clockMs);
    if (bonus) result.bonus = bonus;
    const next = [...results, result];
    setResults(next);
    onResults(next);
    setPhase("reveal");
  }

  let markers: MapMarker[] = [];
  let focus: MapFocus;
  if (phase === "aiming") {
    focus = { key: `snipe-${results.length}`, places: [] };
  } else if (phase === "reveal") {
    const guess = last.timedOut ? undefined : last.guess;
    const rivalRound = duel?.botRounds[results.length - 1];
    const rival = rivalRound && !rivalRound.result.timedOut ? rivalRound.result.guess : undefined;
    markers = [
      {
        target: last.target,
        guess,
        guessStyle: "shot",
        labels: true,
        tone: rateScore(last.score).tone,
        rival,
        rivalLabel: duel?.bot.name,
      },
    ];
    focus = {
      key: `snipe-reveal-${results.length}`,
      places: [last.target, ...(guess ? [guess] : []), ...(rival ? [rival] : [])],
    };
  } else {
    markers = results.map((r, i) => ({
      target: r.target,
      guess: r.timedOut ? undefined : r.guess,
      guessStyle: "shot",
      delay: 0.2 + i * 0.3,
    }));
    focus = { key: "snipe-summary", places: [] };
  }

  return (
    <>
      <div className="map-wrap">
        <MapView
          region={region}
          markers={markers}
          focus={focus}
          snipe={
            deadline
              ? { target: target.label, swayMiles: SWAY_MILES[mode] * region.scale, deadline, onShot: shoot, onTimeout: timeUp }
              : undefined
          }
        />
      </div>
      <section className="panel" aria-live="polite">
        {phase !== "summary" &&
          (duel ? (
            <DuelScoreboard duel={duel} results={results} playing={phase === "aiming"} />
          ) : (
            <StatusBar results={results} playing={phase === "aiming"} />
          ))}

        {phase === "aiming" && (
          <div className="target-card" key={results.length}>
            <span className="target-kicker">🎯 Snipe this city · {modeLabel}</span>
            <span className="target-name">{target.name}</span>
            <span className="target-admin">{region.adminName(target.admin)}</span>
            {deadline > 0 && (
              <ShotClock
                deadline={deadline}
                seconds={clockSeconds}
                rival={duel ? { bot: duel.bot, firedMs: duel.botRounds[results.length].firedMs } : undefined}
              />
            )}
          </div>
        )}

        {phase === "reveal" && (
          <Reveal
            key={results.length}
            result={last}
            streak={currentStreak(results.map((r) => r.score))}
            isLast={results.length >= ROUNDS}
            onNext={() => setPhase(results.length >= ROUNDS ? "summary" : "aiming")}
            extra={duel && <DuelRoundLine duel={duel} you={last} them={duel.botRounds[results.length - 1]} />}
          >
            {(miles) =>
              last.timedOut ? (
                <>
                  The clock ran out before you fired. <strong>{last.target.label}</strong> was here.
                </>
              ) : (
                <>
                  Your shot landed {miles} from <strong>{last.target.label}</strong>.
                </>
              )
            }
          </Reveal>
        )}

        {phase === "summary" && duel && <DuelSummary duel={duel} results={results} />}
        {phase === "summary" && !duel && (
          <Summary
            results={results}
            title={`City Snipe · ${region.short} · ${modeLabel}`}
            describe={(r) => (r.timedOut ? "⏱ time's up" : "shot landed")}
            max={maxTotal("snipe")}
            share={daily && { title: `${APP_NAME} ${region.short} City Snipe #${dailyNumber(daily.dateKey)}` }}
            actions={
              !daily && (
                <div className="actions">
                  <button className="primary wide" onClick={onPlayAgain}>Play again</button>
                  <button className="secondary wide" onClick={onChangeDifficulty}>Change difficulty</button>
                </div>
              )
            }
          />
        )}
      </section>
    </>
  );
}

/** Pick Easy or Extreme before a City Snipe game. The blank map waits behind it. */
export function SnipeSetup({ region, onPick }: { region: Region; onPick(d: SnipeDifficulty): void }) {
  return (
    <>
      <div className="map-wrap">
        <MapView region={region} markers={[]} />
      </div>
      <section className="panel snipe-setup">
        <h2>🎯 City Snipe</h2>
        <p className="muted">
          We name a city, you find it on the blank map. Hold to aim through the scope, release to fire.
        </p>
        <div className="difficulty">
          <button className="diff easy" onClick={() => onPick("easy")}>
            <strong>Easy</strong>
            <span>{region.snipeTiers.easy.length} major cities</span>
          </button>
          <button className="diff extreme" onClick={() => onPick("extreme")}>
            <strong>Extreme</strong>
            <span>Any of {region.snipeTiers.extreme.length.toLocaleString("en-US")} cities &amp; towns</span>
          </button>
        </div>
      </section>
    </>
  );
}

/** Draining shot-clock bar with seconds left; ticks and turns red near the end. */
function ShotClock({ deadline, seconds, rival }: {
  deadline: number;
  seconds: number;
  /** Duel: the opponent's status (aiming… / fired!). */
  rival?: { bot: Bot; firedMs: number | null };
}) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      setNow(performance.now());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [deadline]);

  const left = Math.max(0, deadline - now);
  const secs = Math.ceil(left / 1000);
  const hurry = secs <= HURRY_SECONDS;

  // One tick per second during the last few, more urgent in the final two.
  const lastSec = useRef(secs);
  useEffect(() => {
    if (secs < lastSec.current && secs > 0 && secs <= HURRY_SECONDS) {
      sfx.clock(secs <= 2);
      if (secs <= 2) vibrate(15);
    }
    lastSec.current = secs;
  }, [secs]);

  const elapsed = seconds * 1000 - left;
  const rivalFired = !!rival && rival.firedMs !== null && elapsed >= rival.firedMs;
  useEffect(() => {
    if (rivalFired) {
      sfx.rivalShot();
      vibrate(10);
    }
  }, [rivalFired]);

  return (
    <>
      <div className={`shot-clock${hurry ? " hurry" : ""}`} role="timer" aria-label={`${secs} seconds left`}>
        <div className="shot-clock-bar">
          <i style={{ transform: `scaleX(${left / (seconds * 1000)})` }} />
        </div>
        <span className="shot-clock-secs">⏱ {secs}s</span>
      </div>
      {rival && (
        <div className={`rival-status${rivalFired ? " fired" : ""}`}>
          {rival.bot.avatar} <strong>{rival.bot.name}</strong> {rivalFired ? "fired! 💥" : "is aiming…"}
        </div>
      )}
    </>
  );
}
