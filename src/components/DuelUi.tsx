import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Region } from "../regions/types";
import { BOT_SKILLS, botRounds, randomBot, randomBotName, type Bot, type BotRound } from "../game/bot";
import { ROUNDS, duelTargets } from "../game/puzzle";
import { randomSeed } from "../game/random";
import { totalScore, type RoundResult } from "../game/round";
import { getNumber, getText, setNumber, setText } from "../game/storage";
import type { City } from "../game/cities";
import { fmt } from "../format";
import { sfx, vibrate } from "../fx/sound";
import { confetti } from "../fx/confetti";
import { useCountUp } from "../fx/useCountUp";
import { MapView } from "./MapView";
import { SnipeGame } from "./SnipeGame";
import { SHOT_CLOCK } from "../game/snipe-settings";

// Duel: head to head against an opponent over five City Snipe rounds; higher total wins.
// For now the opponent is a bot rolling its shots with RNG (see game/bot.ts).

const NAME_MAX = 16;
export const DUEL_CLOCK_MS = SHOT_CLOCK.daily * 1000;

export type DuelOutcome = "win" | "loss" | "draw";
export type DuelRecord = Record<DuelOutcome, number>;

/** What SnipeGame needs to run a duel round. */
export interface DuelInfo {
  playerName: string;
  bot: Bot;
  botRounds: BotRound[];
  record: DuelRecord;
  onRematch(): void;
  onNewOpponent(): void;
}

export function loadRecord(): DuelRecord {
  return { win: getNumber("duel-wins", 0), loss: getNumber("duel-losses", 0), draw: getNumber("duel-draws", 0) };
}

export function duelOutcome(you: number, them: number): DuelOutcome {
  return you > them ? "win" : you < them ? "loss" : "draw";
}

interface Match {
  id: number;
  bot: Bot;
  targets: City[];
  botRounds: BotRound[];
}

function newMatch(region: Region, bot: Bot): Match {
  const seed = randomSeed();
  const targets = duelTargets(region, seed);
  return { id: seed, bot, targets, botRounds: botRounds(bot, targets, DUEL_CLOCK_MS, Math.random, region.scale) };
}

type Stage = "name" | "matching" | "versus" | "playing";

/** The whole duel flow: name → find opponent → versus card → five rounds → result. */
export function DuelScreen({ region }: { region: Region }) {
  const [playerName, setPlayerName] = useState(() => getText("player-name"));
  const [stage, setStage] = useState<Stage>(() => (getText("player-name") ? "matching" : "name"));
  const [match, setMatch] = useState<Match | null>(null);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [record, setRecord] = useState(loadRecord);
  const counted = useRef<number | null>(null);

  function findOpponent() {
    setMatch(null);
    setResults([]);
    setStage("matching");
  }

  function onResults(next: RoundResult[]) {
    setResults(next);
    if (!match || next.length < ROUNDS || counted.current === match.id) return;
    // Count each finished duel once.
    counted.current = match.id;
    const outcome = duelOutcome(totalScore(next), totalScore(match.botRounds.map((r) => r.result)));
    const key = { win: "duel-wins", loss: "duel-losses", draw: "duel-draws" }[outcome];
    setNumber(key, getNumber(key, 0) + 1);
    setRecord(loadRecord());
  }

  if (stage === "name") {
    return (
      <Lobby region={region}>
        <NameForm
          initial={playerName}
          onSubmit={(name) => {
            setPlayerName(name);
            setText("player-name", name);
            findOpponent();
          }}
        />
      </Lobby>
    );
  }

  if (stage === "matching" || !match) {
    return (
      <Lobby region={region}>
        <Matchmaking
          avoidName={playerName}
          onFound={(bot) => {
            setMatch(newMatch(region, bot));
            setStage("versus");
          }}
        />
      </Lobby>
    );
  }

  if (stage === "versus") {
    return (
      <Lobby region={region}>
        <Versus
          playerName={playerName}
          bot={match.bot}
          record={record}
          onStart={() => setStage("playing")}
          onRename={() => setStage("name")}
          onReroll={findOpponent}
        />
      </Lobby>
    );
  }

  return (
    <SnipeGame
      key={match.id}
      region={region}
      game={{
        duel: {
          playerName,
          bot: match.bot,
          botRounds: match.botRounds,
          record,
          onRematch: () => {
            setResults([]);
            setMatch(newMatch(region, match.bot));
          },
          onNewOpponent: findOpponent,
        },
      }}
      targets={match.targets}
      initialResults={results}
      onResults={onResults}
    />
  );
}

/** Blank map behind a lobby panel. */
function Lobby({ region, children }: { region: Region; children: React.ReactNode }) {
  return (
    <>
      <div className="map-wrap">
        <MapView region={region} markers={[]} />
      </div>
      <section className="panel duel-lobby">{children}</section>
    </>
  );
}

function NameForm({ initial, onSubmit }: { initial: string; onSubmit(name: string): void }) {
  const [name, setName] = useState(initial);
  const clean = name.trim().replace(/\s+/g, " ");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (clean) onSubmit(clean);
      }}
    >
      <h2 className="duel-heading">⚔️ Duel</h2>
      <p className="muted">Five cities, head to head. Highest total score wins.</p>
      <label className="duel-name">
        <span>Your name</span>
        <input
          value={name}
          maxLength={NAME_MAX}
          autoFocus
          autoComplete="nickname"
          placeholder="e.g. PrairieHawk"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <button className="primary wide" disabled={!clean}>
        Find an opponent
      </button>
    </form>
  );
}

/** Fake matchmaking: names flicker by, then an opponent locks in. */
function Matchmaking({ avoidName, onFound }: { avoidName: string; onFound(bot: Bot): void }) {
  const [flicker, setFlicker] = useState(() => randomBotName());
  useEffect(() => {
    const spin = setInterval(() => {
      setFlicker(randomBotName());
      sfx.tick(0.2);
    }, 90);
    const done = setTimeout(() => {
      clearInterval(spin);
      sfx.lockOn();
      vibrate(30);
      onFound(randomBot(Math.random, avoidName));
    }, 1600);
    return () => {
      clearInterval(spin);
      clearTimeout(done);
    };
  }, []);
  return (
    <div className="matchmaking" aria-live="polite">
      <div className="mm-radar" aria-hidden />
      <p className="mm-title">Finding an opponent…</p>
      <p className="mm-name">{flicker}</p>
    </div>
  );
}

function Versus({ playerName, bot, record, onStart, onRename, onReroll }: {
  playerName: string;
  bot: Bot;
  record: DuelRecord;
  onStart(): void;
  onRename(): void;
  onReroll(): void;
}) {
  const skill = BOT_SKILLS[bot.skill];
  return (
    <div className="versus">
      <div className="vs-row">
        <div className="vs-side you">
          <span className="vs-avatar" aria-hidden>🎯</span>
          <strong className="vs-name">{playerName}</strong>
          <button className="link" onClick={onRename}>Change name</button>
        </div>
        <span className="vs-badge" aria-hidden>VS</span>
        <div className="vs-side them">
          <span className="vs-avatar" aria-hidden>{bot.avatar}</span>
          <strong className="vs-name">{bot.name}</strong>
          <SkillTag skill={bot.skill} />
        </div>
      </div>
      <p className="vs-note muted">
        {skill.label} bot · Your record {record.win}W – {record.loss}L{record.draw ? ` – ${record.draw}D` : ""}
      </p>
      <div className="actions">
        <button className="primary wide duel-go" onClick={onStart}>Start duel</button>
        <button className="secondary wide" onClick={onReroll}>Find someone else</button>
      </div>
    </div>
  );
}

export function SkillTag({ skill }: { skill: Bot["skill"] }) {
  const s = BOT_SKILLS[skill];
  return (
    <span className={`skill-tag skill-${skill}`}>
      {"★".repeat(s.stars)}
      <span className="skill-dim">{"★".repeat(4 - s.stars)}</span> {s.label}
    </span>
  );
}

/** Head-to-head totals during a duel. The bot's total only counts rounds you've seen. */
export function DuelScoreboard({ duel, results, playing }: { duel: DuelInfo; results: RoundResult[]; playing: boolean }) {
  const you = totalScore(results);
  const them = totalScore(duel.botRounds.slice(0, results.length).map((r) => r.result));
  const delay = playing ? 0 : 850;
  const shownYou = useCountUp(you, { duration: 900, delay });
  const shownThem = useCountUp(them, { duration: 900, delay: delay + 300 });
  const round = playing ? results.length + 1 : results.length;
  const lead = you === them ? 0 : you > them ? 1 : -1;
  return (
    <div className="duel-board">
      <div className={`db-side you${lead > 0 ? " lead" : ""}`}>
        <span className="db-name">🎯 {duel.playerName}</span>
        <strong className="db-score">{fmt(shownYou)}</strong>
      </div>
      <div className="db-mid">
        <span className="db-round">R{round}/{ROUNDS}</span>
        <span className="db-dots" aria-hidden>
          {Array.from({ length: ROUNDS }, (_, i) => {
            if (i >= results.length) return <i key={i} className={i === results.length && playing ? "current" : undefined} />;
            const o = duelOutcome(results[i].score + (results[i].bonus ?? 0), roundTotal(duel.botRounds[i].result));
            return <i key={i} className={o} />;
          })}
        </span>
      </div>
      <div className={`db-side them${lead < 0 ? " lead" : ""}`}>
        <span className="db-name">{duel.bot.avatar} {duel.bot.name}</span>
        <strong className="db-score">{fmt(shownThem)}</strong>
      </div>
    </div>
  );
}

export const roundTotal = (r: RoundResult) => r.score + (r.bonus ?? 0);

/** One line in the reveal: how the opponent did this round, and who took it. */
export function DuelRoundLine({ duel, you, them }: { duel: DuelInfo; you: RoundResult; them: BotRound }) {
  const outcome = duelOutcome(roundTotal(you), roundTotal(them.result));
  const label = { win: "Round won!", loss: "Round lost", draw: "Tied round" }[outcome];
  return (
    <div className={`duel-round ${outcome}`}>
      <span className="dr-them">
        {duel.bot.avatar} <strong>{duel.bot.name}</strong>{" "}
        {them.result.timedOut ? (
          <>ran out of time</>
        ) : (
          <>
            landed {them.result.miles < 1 ? "<1" : fmt(Math.round(them.result.miles))} mi · +{fmt(them.result.score)}
            {!!them.result.bonus && <span className="dr-bonus"> ⚡{fmt(them.result.bonus)}</span>}
          </>
        )}
      </span>
      <span className="dr-outcome">{label}</span>
    </div>
  );
}

/** End of the duel: who won, round by round, rematch. */
export function DuelSummary({ duel, results }: { duel: DuelInfo; results: RoundResult[] }) {
  const you = totalScore(results);
  const them = totalScore(duel.botRounds.map((r) => r.result));
  const outcome = duelOutcome(you, them);
  const shownYou = useCountUp(you, { fromZero: true, duration: 1100, delay: 300 });
  const shownThem = useCountUp(them, { fromZero: true, duration: 1100, delay: 300 });
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      setRevealed(true);
      if (outcome === "win") {
        sfx.fanfare(true);
        vibrate([40, 60, 40, 60, 120]);
        confetti({ x: innerWidth / 2, y: 0, count: 320, rain: true });
      } else if (outcome === "loss") {
        sfx.oof();
        vibrate(120);
      } else sfx.stamp();
    }, 1500);
    return () => clearTimeout(id);
  }, []);

  const r = duel.record;
  return (
    <div className={`duel-summary ${outcome}`}>
      <div className={`ds-banner${revealed ? " show" : ""}`}>
        {{ win: "🏆 VICTORY", loss: "💀 DEFEAT", draw: "🤝 DRAW" }[outcome]}
      </div>
      <div className="ds-totals">
        <div className={`ds-side${outcome === "win" ? " winner" : ""}`}>
          <span>🎯 {duel.playerName}</span>
          <strong>{fmt(shownYou)}</strong>
        </div>
        <span className="ds-vs">vs</span>
        <div className={`ds-side${outcome === "loss" ? " winner" : ""}`}>
          <span>{duel.bot.avatar} {duel.bot.name}</span>
          <strong>{fmt(shownThem)}</strong>
        </div>
      </div>
      <ol className="ds-rounds">
        {results.map((res, i) => {
          const b = duel.botRounds[i].result;
          const o = duelOutcome(roundTotal(res), roundTotal(b));
          return (
            <li key={i} style={{ "--i": i } as CSSProperties}>
              <span className="ds-city">{res.target.label}</span>
              <span className={`ds-pts${o === "win" ? " won" : ""}`}>{res.timedOut ? "⏱" : fmt(roundTotal(res))}</span>
              <span className={`ds-pts${o === "loss" ? " won" : ""}`}>{b.timedOut ? "⏱" : fmt(roundTotal(b))}</span>
            </li>
          );
        })}
      </ol>
      <p className="muted ds-record">
        <SkillTag skill={duel.bot.skill} /> · Record {r.win}W – {r.loss}L{r.draw ? ` – ${r.draw}D` : ""}
      </p>
      <div className="actions">
        <button className="primary wide" onClick={duel.onRematch}>Rematch {duel.bot.name}</button>
        <button className="secondary wide" onClick={duel.onNewOpponent}>New opponent</button>
      </div>
    </div>
  );
}
