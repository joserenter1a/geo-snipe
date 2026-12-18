import { useEffect, useMemo, useState } from "react";
import { loadRegion } from "./regions";
import type { Region } from "./regions/types";
import {
  ROUNDS,
  dailyNumber,
  dailySnipeTargets,
  dailyTargets,
  practiceTargets,
  snipeTargets,
  todayKey,
  type SnipeDifficulty,
} from "./game/puzzle";
import { randomSeed } from "./game/random";
import { totalScore, type RoundResult, maxTotal } from "./game/round";
import { loadDaily, saveDaily } from "./game/storage";
import { gradeTotal } from "./fx/rating";
import { useTheme } from "./theme";
import { Game } from "./components/Game";
import { DIFFICULTY_LABEL, SnipeGame, SnipeSetup } from "./components/SnipeGame";
import { DuelScreen } from "./components/DuelUi";
import { Home, type DailyStatus } from "./components/Home";
import { HelpDialog } from "./components/HelpDialog";
import { ConfettiCanvas } from "./fx/confetti";
import { isMuted, onMutedChange, setMuted, unlockAudio } from "./fx/sound";

/** Screens, in the URL hash. "home" is the landing page (no hash). */
export type Route = "home" | "snipe-daily" | "snipe" | "duel" | "daily" | "practice";
const ROUTES: Route[] = ["home", "snipe-daily", "snipe", "duel", "daily", "practice"];

export function App() {
  const [region, setRegion] = useState<Region | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [route, navigate] = useRoute();
  const [helpOpen, setHelpOpen] = useState(false);
  const [theme, setTheme] = useTheme();
  const muted = useMuted();
  const dateKey = useDateKey();

  // Unlimited games live here (not in their game components) so going back to the menu and
  // returning keeps them going.
  const [practiceSeed, setPracticeSeed] = useState(randomSeed);
  const [practiceResults, setPracticeResults] = useState<RoundResult[]>([]);
  const [snipeDifficulty, setSnipeDifficulty] = useState<SnipeDifficulty | null>(null);
  const [snipeSeed, setSnipeSeed] = useState(randomSeed);
  const [snipeResults, setSnipeResults] = useState<RoundResult[]>([]);

  useEffect(() => {
    // Audio can only start after a user gesture: unlock it on the first one.
    const unlock = () => unlockAudio();
    addEventListener("pointerdown", unlock);
    addEventListener("keydown", unlock);
    return () => {
      removeEventListener("pointerdown", unlock);
      removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    loadRegion("us").then(setRegion, (e) => setError(String(e)));
  }, []);

  // Both dailies re-read saved progress whenever the route changes (e.g. back on the menu).
  const pinDaily = useMemo(() => {
    if (!region) return null;
    const targets = dailyTargets(region, dateKey);
    return { targets, results: loadDaily("pin", region.id, dateKey, targets, region.byLabel) };
  }, [region, dateKey, route]);

  const snipeDaily = useMemo(() => {
    if (!region) return null;
    const targets = dailySnipeTargets(region, dateKey);
    return { targets, results: loadDaily("snipe", region.id, dateKey, targets, region.byLabel) };
  }, [region, dateKey, route]);

  const practice = useMemo(
    () => (region ? practiceTargets(region, practiceSeed) : null),
    [region, practiceSeed],
  );

  const snipe = useMemo(
    () => (region && snipeDifficulty ? snipeTargets(region, snipeDifficulty, snipeSeed) : null),
    [region, snipeDifficulty, snipeSeed],
  );

  function newSnipe(difficulty: SnipeDifficulty | null) {
    setSnipeResults([]);
    setSnipeSeed(randomSeed());
    setSnipeDifficulty(difficulty);
  }

  const status = (results: RoundResult[] | undefined, game: "pin" | "snipe"): DailyStatus | null =>
    results
      ? {
          number: dailyNumber(dateKey),
          roundsPlayed: results.length,
          total: totalScore(results),
          grade: gradeTotal(totalScore(results), maxTotal(game)).letter,
        }
      : null;

  const snipeUnfinished = snipeDifficulty !== null && snipeResults.length > 0 && snipeResults.length < ROUNDS;

  const overlays = (
    <>
      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
      <ConfettiCanvas />
    </>
  );

  if (route === "home") {
    return (
      <div className="app">
        <Home
          region={region}
          snipeDaily={status(snipeDaily?.results, "snipe")}
          pinDaily={status(pinDaily?.results, "pin")}
          practiceRounds={practiceResults.length}
          snipeInProgress={snipeUnfinished ? { difficulty: snipeDifficulty, round: snipeResults.length + 1 } : null}
          onOpen={navigate}
          onSnipe={(d) => {
            // Resume an unfinished game at that difficulty; otherwise start a fresh one.
            if (!(snipeUnfinished && d === snipeDifficulty)) newSnipe(d);
            navigate("snipe");
          }}
          theme={theme}
          onTheme={setTheme}
          muted={muted}
          onToggleMute={() => setMuted(!muted)}
          onHelp={() => setHelpOpen(true)}
        />
        {overlays}
      </div>
    );
  }

  const title = {
    "snipe-daily": `🎯 Daily Snipe #${dailyNumber(dateKey)}`,
    snipe: `🎯 City Snipe${snipeDifficulty ? ` · ${DIFFICULTY_LABEL[snipeDifficulty]}` : ""}`,
    duel: "⚔️ Duel",
    daily: `📍 Pin Drop Daily #${dailyNumber(dateKey)}`,
    practice: "📍 Pin Drop Practice",
  }[route];

  return (
    <div className="app">
      <header>
        <button className="icon back-btn" aria-label="Back to menu" onClick={() => navigate("home")}>‹</button>
        <h1 className="screen-title">{title}</h1>
        <button className="icon" aria-label={muted ? "Turn sound on" : "Mute"} onClick={() => setMuted(!muted)}>
          {muted ? "🔇" : "🔊"}
        </button>
        <button className="icon" aria-label="How to play" onClick={() => setHelpOpen(true)}>?</button>
      </header>

      {error && <p className="panel">Couldn't load the map: {error}</p>}
      {!region && !error && <p className="loading">Loading map…</p>}

      {region && snipeDaily && route === "snipe-daily" && (
        <SnipeGame
          key={`snipe-daily:${dateKey}`}
          region={region}
          game={{ dateKey }}
          targets={snipeDaily.targets}
          initialResults={snipeDaily.results}
          onResults={(r) => saveDaily("snipe", region.id, dateKey, r)}
        />
      )}

      {region && route === "snipe" && !snipe && <SnipeSetup region={region} onPick={newSnipe} />}
      {region && route === "snipe" && snipe && snipeDifficulty && (
        <SnipeGame
          key={`snipe:${snipeSeed}`}
          region={region}
          game={{ difficulty: snipeDifficulty }}
          targets={snipe}
          initialResults={snipeResults}
          onResults={setSnipeResults}
          onPlayAgain={() => newSnipe(snipeDifficulty)}
          onChangeDifficulty={() => newSnipe(null)}
        />
      )}

      {region && route === "duel" && <DuelScreen region={region} />}

      {region && pinDaily && route === "daily" && (
        <Game
          key={`daily:${dateKey}`}
          region={region}
          targets={pinDaily.targets}
          initialResults={pinDaily.results}
          onResults={(r) => saveDaily("pin", region.id, dateKey, r)}
          daily={{ dateKey }}
        />
      )}
      {region && practice && route === "practice" && (
        <Game
          key={`practice:${practiceSeed}`}
          region={region}
          targets={practice}
          initialResults={practiceResults}
          onResults={setPracticeResults}
          onPlayAgain={() => {
            setPracticeResults([]);
            setPracticeSeed(randomSeed());
          }}
        />
      )}

      {overlays}
    </div>
  );
}

function parseRoute(): Route {
  const r = location.hash.slice(1) as Route;
  return ROUTES.includes(r) ? r : "home";
}

/**
 * Screen in the URL hash (#snipe-daily, #snipe, #daily, #practice; none = landing page), so the
 * phone's back gesture returns to the menu and modes can be linked to directly.
 */
function useRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState(parseRoute);
  useEffect(() => {
    const onPop = () => setRoute(parseRoute());
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);
  function navigate(r: Route) {
    history.pushState(null, "", r === "home" ? location.pathname + location.search : `#${r}`);
    setRoute(r);
  }
  return [route, navigate];
}

function useMuted() {
  const [muted, set] = useState(isMuted);
  useEffect(() => onMutedChange(set), []);
  return muted;
}

/** Today's date; rolls over when the player comes back to the tab after midnight. */
function useDateKey() {
  const [key, setKey] = useState(() => todayKey());
  useEffect(() => {
    const refresh = () => setKey(todayKey());
    document.addEventListener("visibilitychange", refresh);
    const id = setInterval(refresh, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      clearInterval(id);
    };
  }, []);
  return key;
}
