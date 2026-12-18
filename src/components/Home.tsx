import type { CSSProperties } from "react";
import type { Region, RegionId } from "../regions/types";
import { REGIONS } from "../regions";
import type { Route } from "../App";
import { ROUNDS, type SnipeDifficulty } from "../game/puzzle";
import { fmt } from "../format";
import { APP_NAME, AUTHOR_NAME, AUTHOR_URL } from "../config";
import { LogoMark } from "./LogoMark";
import type { ThemePref } from "../theme";
import { reducedMotion } from "../fx/useCountUp";

export interface DailyStatus {
  number: number;
  roundsPlayed: number;
  total: number;
  grade: string;
}

interface Props {
  /** The picked map; `region` is null while it loads. */
  regionId: RegionId;
  onRegion(id: RegionId): void;
  region: Region | null;
  snipeDaily: DailyStatus | null;
  pinDaily: DailyStatus | null;
  /** Rounds played in the current Pin Drop practice game. */
  practiceRounds: number;
  /** Unfinished unlimited City Snipe game, if any. */
  snipeInProgress: { difficulty: SnipeDifficulty; round: number } | null;
  onOpen(route: Route): void;
  onSnipe(difficulty: SnipeDifficulty): void;
  theme: ThemePref;
  onTheme(t: ThemePref): void;
  muted: boolean;
  onToggleMute(): void;
  onHelp(): void;
}

/**
 * Landing page. City Snipe is the featured mode; Pin Drop's modes sit below it.
 * Leaderboards will live here once duel mode adds accounts.
 */
export function Home(props: Props) {
  const { region, snipeDaily, pinDaily, practiceRounds, snipeInProgress, onOpen, onSnipe } = props;

  const snipeButton = (d: SnipeDifficulty, label: string, sub: string) => (
    <button className={`diff ${d}`} onClick={() => onSnipe(d)}>
      <strong>{label}</strong>
      <span>{snipeInProgress?.difficulty === d ? `Continue · ${snipeInProgress.round}/${ROUNDS}` : sub}</span>
    </button>
  );

  return (
    <main className="home">
      <div className="home-head">
        <h1 className="logo">
          <LogoMark className="logo-mark" /> {APP_NAME}
        </h1>
        <p className="tagline">How well do you know the map?</p>
      </div>

      <div className="segmented region-picker" role="radiogroup" aria-label="Map">
        {REGIONS.map((r) => (
          <button
            key={r.id}
            role="radio"
            aria-checked={props.regionId === r.id}
            className={props.regionId === r.id ? "active" : undefined}
            onClick={() => props.onRegion(r.id)}
          >
            <span aria-hidden>{r.icon}</span> {r.short}
          </button>
        ))}
      </div>

      <section className="marquee" aria-labelledby="marquee-title">
        <div className="marquee-art">
          <SnipeHero region={region} />
        </div>
        <div className="marquee-body">
          <span className="marquee-badge">★ Featured</span>
          <h2 id="marquee-title" className="marquee-title">City Snipe</h2>
          <p className="marquee-desc">Put your sharpshooting and geography skills to the test.</p>
          <button className="marquee-daily" onClick={() => onOpen("snipe-daily")}>
            <span className="md-label">
              Daily Snipe {snipeDaily && <span className="mode-badge">#{snipeDaily.number}</span>}
            </span>
            <span className="md-status">{dailyLabel(snipeDaily)}</span>
          </button>
          <button className="marquee-duel" onClick={() => onOpen("duel")}>
            <span className="md-label">⚔️ Duel</span>
            <span className="md-status">Head to head · Play</span>
          </button>
          <div className="mode-split">
            {snipeButton("easy", "Easy", "Major cities")}
            {snipeButton("extreme", "Extreme", "Any town")}
          </div>
        </div>
      </section>

      <section className="pin-section" aria-labelledby="pin-title">
        <h2 id="pin-title" className="section-title">
          📍 Pin Drop <span>Name the city under the pin</span>
        </h2>
        <div className="pin-modes">
          <button className="mode-card mode-daily" onClick={() => onOpen("daily")} style={{ "--i": 0 } as CSSProperties}>
            <span className="mode-title">
              Daily {pinDaily && <span className="mode-badge">#{pinDaily.number}</span>}
            </span>
            <span className="mode-desc">Five cities, same for everyone.</span>
            <span className="mode-cta">{dailyLabel(pinDaily)}</span>
          </button>
          <button className="mode-card mode-practice" onClick={() => onOpen("practice")} style={{ "--i": 1 } as CSSProperties}>
            <span className="mode-title">Practice</span>
            <span className="mode-desc">Unlimited games to learn the map.</span>
            <span className="mode-cta">
              {practiceRounds > 0 && practiceRounds < ROUNDS ? `Continue · ${practiceRounds + 1}/${ROUNDS}` : "Play"}
            </span>
          </button>
        </div>
      </section>

      {/* Placeholder until duel mode brings accounts and a backend. */}
      <section className="leaderboard" aria-label="Leaderboards (coming soon)">
        <div className="leaderboard-head">
          <span className="leaderboard-title">🏆 High scores</span>
          <span className="soon">Coming soon</span>
        </div>
        <ol className="leaderboard-rows" aria-hidden>
          {["25,000", "24,310", "23,875"].map((score, i) => (
            <li key={i}>
              <span className="lb-rank">{i + 1}</span>
              <span className="lb-name">???</span>
              <span className="lb-score">{score}</span>
            </li>
          ))}
        </ol>
        <p className="muted small">Daily rankings and head-to-head duels are on the way.</p>
      </section>

      <footer className="home-footer">
        <div className="segmented" role="radiogroup" aria-label="Theme">
          {(["auto", "light", "dark"] as const).map((t) => (
            <button
              key={t}
              role="radio"
              aria-checked={props.theme === t}
              className={props.theme === t ? "active" : undefined}
              onClick={() => props.onTheme(t)}
            >
              {t === "auto" ? "Auto" : t === "light" ? "☀️ Light" : "🌙 Dark"}
            </button>
          ))}
        </div>
        <div className="home-footer-buttons">
          <button className="icon" aria-label={props.muted ? "Turn sound on" : "Mute"} onClick={props.onToggleMute}>
            {props.muted ? "🔇" : "🔊"}
          </button>
          <button className="icon" aria-label="How to play" onClick={props.onHelp}>?</button>
        </div>
      </footer>
      <p className="credits muted small">
        City data © <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a> (CC BY 4.0) ·
        World map from <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>
      </p>
      <p className="byline">
        Created by <a href={AUTHOR_URL} target="_blank" rel="noreferrer">{AUTHOR_NAME}</a>
      </p>
    </main>
  );
}

function dailyLabel(daily: DailyStatus | null) {
  if (!daily || daily.roundsPlayed === 0) return "Play";
  if (daily.roundsPlayed < ROUNDS) return `Continue · ${daily.roundsPlayed + 1}/${ROUNDS}`;
  return `✓ ${fmt(daily.total)} · ${daily.grade}`;
}

/** Seconds per city: glide to it, settle, fire, hold. */
const SEG = 1.8;
const MOVE = 0.9;
const FIRE = 1.15;

/**
 * A scope reticle gliding across the blank map, firing on one city after another. Uses SVG's
 * own animation (SMIL) so it runs without JavaScript timers. Static when reduced motion is on.
 */
function SnipeHero({ region }: { region: Region | null }) {
  if (!region) return <div className="hero-map hero-map-loading" />;
  // Cities the animation "snipes", in order.
  const pts = region.heroCities.map((l) => region.byLabel.get(l))
    .map((c) => (c ? region.project(c) : null))
    .filter((p): p is [number, number] => !!p);
  const n = pts.length;
  const D = n * SEG;
  const f = (s: number) => (s / D).toFixed(4);
  const xy = (p: [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;

  // Reticle path: start on the last city, then glide to each one and hold.
  const values = [xy(pts[n - 1])];
  const keyTimes = ["0"];
  const splines: string[] = [];
  pts.forEach((p, i) => {
    values.push(xy(p), xy(p));
    keyTimes.push(f(i * SEG + MOVE), i === n - 1 ? "1" : f((i + 1) * SEG));
    splines.push("0.45 0 0.2 1", "0 0 1 1");
  });
  const still = reducedMotion();

  return (
    <svg
      className="hero-map"
      viewBox={`0 0 ${region.width} ${region.height}`}
      style={{ aspectRatio: `${region.width} / ${region.height}` }}
      aria-hidden
    >
      <path className="land" d={region.landPath} />
      {pts.map(([x, y], i) => {
        const s = (i * SEG + FIRE) / D;
        const show = `0;${s.toFixed(4)};${(s + 0.004).toFixed(4)};0.97;1`;
        const ring = `0;${s.toFixed(4)};${(s + 0.002).toFixed(4)};${(s + 0.45 / D).toFixed(4)};1`;
        return (
          <g key={i} transform={`translate(${x},${y})`}>
            {!still && (
              <circle className="hero-shock" r={10}>
                <animate attributeName="r" values="10;10;10;70;70" keyTimes={ring} dur={`${D}s`} repeatCount="indefinite" />
                <animate attributeName="opacity" values="0;0;0.9;0;0" keyTimes={ring} dur={`${D}s`} repeatCount="indefinite" />
              </circle>
            )}
            <g opacity={still ? 1 : 0}>
              {!still && <animate attributeName="opacity" values="0;0;1;1;0" keyTimes={show} dur={`${D}s`} repeatCount="indefinite" />}
              <circle className="pin" r={13} strokeWidth={4} />
              <circle className="pin-core" r={4.5} />
            </g>
          </g>
        );
      })}
      <g className="hero-reticle" transform={`translate(${xy(still ? pts[0] : pts[n - 1])})`}>
        {!still && (
          <animateTransform
            attributeName="transform"
            type="translate"
            values={values.join(";")}
            keyTimes={keyTimes.join(";")}
            calcMode="spline"
            keySplines={splines.join(";")}
            dur={`${D}s`}
            repeatCount="indefinite"
          />
        )}
        <circle r={72} className="reticle-glass" />
        <circle r={72} className="reticle-ring" />
        <path d="M-72 0H-22M22 0H72M0 -72V-22M0 22V72" className="reticle-posts" />
        <path d="M-22 0H22M0 -22V22" className="reticle-hair" />
        <circle r={6} className="reticle-dot" />
      </g>
    </svg>
  );
}
