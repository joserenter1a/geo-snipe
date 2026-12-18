import { useEffect, useState } from "react";
import type { Region } from "../regions/types";
import type { City } from "../game/cities";
import { ROUNDS } from "../game/puzzle";
import { scoreGuess, type RoundResult } from "../game/round";
import { currentStreak, rateScore } from "../fx/rating";
import { sfx, vibrate } from "../fx/sound";
import { MapView, type MapFocus, type MapMarker } from "./MapView";
import { GuessInput } from "./GuessInput";
import { Summary } from "./Summary";
import { Reveal, StatusBar } from "./RoundUi";
import { dailyNumber } from "../game/puzzle";
import { APP_NAME } from "../config";

type Phase = "guessing" | "reveal" | "summary";

interface Props {
  region: Region;
  targets: City[];
  initialResults: RoundResult[];
  onResults(results: RoundResult[]): void;
  /** Daily only: puzzle date, for the share text and countdown. */
  daily?: { dateKey: string };
  onPlayAgain?(): void;
}

/** Pin Drop: the map shows a pin, the player names the city. */
export function Game({ region, targets, initialResults, onResults, daily, onPlayAgain }: Props) {
  const [results, setResults] = useState(initialResults);
  const [phase, setPhase] = useState<Phase>(
    initialResults.length >= ROUNDS ? "summary" : "guessing",
  );
  const last = results[results.length - 1];

  useEffect(() => {
    if (phase === "guessing") sfx.drop();
  }, [phase, results.length]);

  function guess(city: City) {
    const next = [...results, scoreGuess(targets[results.length], city, region.scale)];
    setResults(next);
    onResults(next);
    setPhase("reveal");
    sfx.whoosh();
    vibrate(10);
  }

  let markers: MapMarker[];
  let focus: MapFocus;
  if (phase === "guessing") {
    markers = [{ target: targets[results.length], pulse: true }];
    focus = { key: `round-${results.length}`, places: [] };
  } else if (phase === "reveal") {
    markers = [{ target: last.target, guess: last.guess, labels: true, tone: rateScore(last.score).tone }];
    focus = { key: `reveal-${results.length}`, places: [last.target, last.guess] };
  } else {
    markers = results.map((r, i) => ({ target: r.target, guess: r.guess, delay: 0.2 + i * 0.3 }));
    focus = { key: "summary", places: [] };
  }

  return (
    <>
      <div className="map-wrap">
        <MapView region={region} markers={markers} focus={focus} showHint={phase === "guessing"} />
      </div>
      <section className="panel" aria-live="polite">
        {phase !== "summary" && <StatusBar results={results} playing={phase === "guessing"} />}

        {phase === "guessing" && (
          <>
            <p className="prompt">Which city is under the pin?</p>
            <GuessInput key={results.length} cities={region.cities} onGuess={guess} />
          </>
        )}

        {phase === "reveal" && (
          <Reveal
            key={results.length}
            result={last}
            streak={currentStreak(results.map((r) => r.score))}
            isLast={results.length >= ROUNDS}
            onNext={() => setPhase(results.length >= ROUNDS ? "summary" : "guessing")}
          >
            {(miles) => (
              <>
                It was <strong>{last.target.label}</strong>. You guessed {last.guess.label}, {miles} away.
              </>
            )}
          </Reveal>
        )}

        {phase === "summary" && (
          <Summary
            results={results}
            title={`${region.short} · ${daily ? `Daily #${dailyNumber(daily.dateKey)}` : "Practice"}`}
            describe={(r) => `you said ${r.guess.label}`}
            share={daily && { title: `${APP_NAME} ${region.short} Pin Drop #${dailyNumber(daily.dateKey)}` }}
            actions={!daily && <button className="primary wide" onClick={onPlayAgain}>Play again</button>}
          />
        )}
      </section>
    </>
  );
}
