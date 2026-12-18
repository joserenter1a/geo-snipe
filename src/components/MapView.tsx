import { useEffect, useRef, useState, type CSSProperties } from "react";
import { select } from "d3-selection";
import "d3-transition";
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import type { Region } from "../regions/types";
import type { City } from "../game/cities";
import type { Rating } from "../fx/rating";
import { getFlag, getNumber, setFlag, setNumber } from "../game/storage";
import { reducedMotion } from "../fx/useCountUp";
import { sfx, vibrate } from "../fx/sound";
import { shake } from "../fx/confetti";
import { ScopeOverlay } from "./ScopeOverlay";
import {
  agitate,
  agitationSway,
  newBreath,
  newMotion,
  stepAim,
  stepBreath,
  swayOffset,
  swayPhases,
  type AimMotion,
  type Breath,
} from "../game/sway";
import { haversineMiles } from "../geo/distance";

export interface MapMarker {
  target: City;
  guess?: City;
  /** Show city names next to the pins (only after the guess is in). */
  labels?: boolean;
  /** Pulse the target while waiting for a guess. */
  pulse?: boolean;
  /** Colors the impact burst at the target once the guess lands. */
  tone?: Rating["tone"];
  /** Seconds to hold this marker's animations (staggers the summary map). */
  delay?: number;
  /** "shot" draws the guess as a bullet hole (City Snipe) instead of a blue dot. */
  guessStyle?: "dot" | "shot";
  /** Duel: the opponent's shot, drawn as a red bullet hole with its name. */
  rival?: City;
  rivalLabel?: string;
}

export interface MapFocus {
  /** Changing the key triggers the camera move. */
  key: string;
  /** Fly to fit these places; an empty list zooms back out to the whole map. */
  places: City[];
}

interface Props {
  region: Region;
  markers: MapMarker[];
  focus?: MapFocus;
  /** Show the "pinch to zoom" hint (until the player has zoomed once). */
  showHint?: boolean;
  /** City Snipe: press and hold to aim through a scope, release to fire. */
  snipe?: {
    target: string;
    /** Full scope sway, in miles (the aim drifts up to about this far). */
    swayMiles: number;
    /** Shot clock: performance.now() time the round ends. Scoped in → the rifle fires itself. */
    deadline: number;
    /** firedAt: performance.now() when the trigger was pulled (the reveal starts a moment later). */
    onShot(at: { lat: number; lon: number }, firedAt: number): void;
    /** Time ran out with no scope up: no shot this round. */
    onTimeout(): void;
  };
}

interface Scope {
  /** Map point under the crosshair (unzoomed map units). */
  aim: [number, number];
  /** Where the crosshair sits on screen (map units of the svg viewport). */
  center: [number, number];
  zoom: number;
  /** Map zoom when the scope went up: scope zoom = base zoom × scope power. */
  baseK: number;
  start: number;
  pointerId: number;
  /** Where the press started, and the latest pointer position (client px). */
  origin: [number, number];
  last: [number, number];
  /** Pointer is over the ✕: releasing cancels instead of firing. */
  overCancel: boolean;
  firing: boolean;
  /** Full sway in unzoomed map units (from swayMiles at the aim point), and this raise's drift pattern. */
  swayAmp: number;
  phases: number[];
  /** Where the shot went (aim + sway at the moment of release), frozen once fired. */
  shotAim?: [number, number];
}

const MAX_ZOOM = 20;
/** Auto-zoom never goes past this, so there's always some context around the pins. */
const MAX_FIT_ZOOM = 2.5;

/** Scope magnification steps, on top of however far the map itself is zoomed. */
const SCOPE_POWERS = [2, 3, 4, 6, 8, 12, 16];
const MAX_SCOPE_ZOOM = 32;
/** The pointer must travel this far before dragging onto ✕ counts (so a press near it can't cancel). */
const CANCEL_ARM_PX = 30;
/** Scope zoom-in time; releasing sooner than this is treated as a tap, not a shot. */
const SCOPE_IN_MS = 220;
/** On touch the crosshair sits this far above the finger so the thumb doesn't hide it. */
const TOUCH_LIFT_PX = 90;

/** The blank map: one land shape, no borders or labels. Pinch/scroll to zoom, drag to pan. */
export function MapView({ region, markers, focus, showHint, snipe }: Props) {
  const { width: W, height: H } = region;
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [t, setT] = useState<ZoomTransform>(zoomIdentity);
  const [hint, setHint] = useState(() => !getFlag("zoomed"));
  // Screen pixels per map unit, so pins and text keep the same size at any screen size.
  const k = usePixelScale(svgRef, W, H);
  const u = (px: number) => px / k;
  const snipeRef = useRef(snipe);
  snipeRef.current = snipe;
  const [scope, setScope] = useState<Scope | null>(null);
  const [tip, setTip] = useState<string | null>(null);
  const [power, setPowerState] = useState(() => getNumber("scope-power", 4));
  const cancelRef = useRef<HTMLButtonElement>(null);
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const scopeIn = useProgress(scope?.start ?? null, SCOPE_IN_MS);
  // Breath/sway simulation, stepped every frame while scoped (refs: it changes 60×/s).
  const breathRef = useRef<Breath>(newBreath());
  const wantHoldRef = useRef(false);
  // Where the barrel really points (lags the finger with inertia), and how agitated the shooter is.
  const motionRef = useRef<AimMotion>(newMotion([0, 0]));
  const lastMoveRef = useRef(0);
  const [, setFrame] = useState(0);

  // Leave the scope if the round ends some other way (e.g. switching modes).
  useEffect(() => {
    if (!snipe) setScope(null);
  }, [snipe]);

  useEffect(() => {
    const svg = svgRef.current!;
    const z = zoom<SVGSVGElement, unknown>()
      // In City Snipe, presses belong to the scope: only the wheel zooms the map (not while scoped).
      .filter((e) =>
        snipeRef.current
          ? e.type === "wheel" && !scopeRef.current
          : (!e.ctrlKey || e.type === "wheel") && !e.button,
      )
      .scaleExtent([1, MAX_ZOOM])
      .extent([[0, 0], [W, H]])
      .translateExtent([[0, 0], [W, H]])
      .on("zoom", (e) => {
        setT(e.transform);
        if (e.sourceEvent) dismissHint();
      });
    zoomRef.current = z;
    select(svg).call(z);
    return () => void select(svg).on(".zoom", null);
  }, [W, H]);

  // Camera moves: fly in on the guess and the answer, back out for the next round.
  useEffect(() => {
    if (!focus || !zoomRef.current) return;
    const pts = focus.places.map(region.project).filter((p): p is [number, number] => !!p);
    const target = pts.length ? fitTransform(pts, W, H) : zoomIdentity;
    select(svgRef.current!)
      .transition()
      .duration(reducedMotion() ? 0 : pts.length ? 850 : 600)
      .call(zoomRef.current.transform, target);
    // Only the key decides when to move; the places list is a new array every render.
  }, [focus?.key]);

  function dismissHint() {
    setHint(false);
    setFlag("zoomed");
  }

  function zoomBy(factor: number) {
    dismissHint();
    if (!zoomRef.current) return;
    select(svgRef.current!).transition().duration(250).call(zoomRef.current.scaleBy, factor);
  }
  function resetZoom() {
    if (!zoomRef.current) return;
    select(svgRef.current!).transition().duration(450).call(zoomRef.current.transform, zoomIdentity);
  }

  // ----- City Snipe scope -----

  /** Screen position (client px) to svg viewport map units. */
  function toMap(clientX: number, clientY: number): [number, number] {
    const r = svgRef.current!.getBoundingClientRect();
    return [
      (clientX - r.left - (r.width - W * k) / 2) / k,
      (clientY - r.top - (r.height - H * k) / 2) / k,
    ];
  }

  /** Svg viewport map units to px inside the map box (for the HTML scope overlay). */
  function toBox(p: [number, number]): [number, number] {
    const r = svgRef.current!.getBoundingClientRect();
    return [p[0] * k + (r.width - W * k) / 2, p[1] * k + (r.height - H * k) / 2];
  }

  function scopeRadius() {
    const r = svgRef.current!.getBoundingClientRect();
    return Math.min(190, Math.min(r.width, r.height) * 0.42);
  }

  function onPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (!snipe || scope || e.button > 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    const R = scopeRadius();
    const lift = e.pointerType === "mouse" ? 0 : TOUCH_LIFT_PX;
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    const cx = clamp(e.clientX, r.left + R * 0.55, r.right - R * 0.55);
    const cy = clamp(e.clientY - lift, r.top + R * 0.55, r.bottom - R * 0.55);
    const aim = t.invert(toMap(e.clientX, e.clientY - lift)) as [number, number];
    breathRef.current = newBreath();
    motionRef.current = newMotion(aim);
    lastMoveRef.current = performance.now();
    setScope({
      aim,
      swayAmp: snipe.swayMiles / milesPerUnit(aim),
      phases: swayPhases(),
      center: toMap(cx, cy),
      zoom: Math.min(MAX_SCOPE_ZOOM, t.k * power),
      baseK: t.k,
      start: performance.now(),
      pointerId: e.pointerId,
      origin: [e.clientX, e.clientY],
      last: [e.clientX, e.clientY],
      overCancel: false,
      firing: false,
    });
    setTip(null);
    sfx.scopeIn();
    vibrate(8);
  }

  function onPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!scope || scope.firing || e.pointerId !== scope.pointerId) return;
    // Right button pressed while holding the left one: bail out.
    if (e.pointerType === "mouse" && e.buttons & 2) return cancelScope();
    // The aim follows the finger like a rifle: drag right, aim moves right.
    const dx = (e.clientX - scope.last[0]) / (k * scope.zoom);
    const dy = (e.clientY - scope.last[1]) / (k * scope.zoom);
    const travelled = Math.hypot(e.clientX - scope.origin[0], e.clientY - scope.origin[1]);
    const overCancel = travelled > CANCEL_ARM_PX && isOver(cancelRef.current, e.clientX, e.clientY, 14);
    if (overCancel && !scope.overCancel) vibrate(12);
    // Fast, jerky finger movement agitates the shooter (more sway); slow, controlled drags don't.
    const now = performance.now();
    const dt = Math.max(0.004, (now - lastMoveRef.current) / 1000);
    lastMoveRef.current = now;
    const speed = Math.hypot(e.clientX - scope.last[0], e.clientY - scope.last[1]) / dt;
    motionRef.current = agitate(motionRef.current, speed, dt);
    setScope({
      ...scope,
      aim: [Math.min(W, Math.max(0, scope.aim[0] + dx)), Math.min(H, Math.max(0, scope.aim[1] + dy))],
      last: [e.clientX, e.clientY],
      overCancel,
    });
  }

  /** Miles per unzoomed map unit around a point (differs for the Alaska/Hawaii insets). */
  function milesPerUnit(p: [number, number]) {
    const a = region.invert(p);
    const b = region.invert([p[0] + 1, p[1]]);
    return a && b ? Math.max(0.05, haversineMiles(a, b)) : 3;
  }

  /** Where the crosshair really points: the steady aim plus the current sway. */
  function effectiveAim(s: Scope): [number, number] {
    if (s.shotAim) return s.shotAim;
    const m = motionRef.current;
    const factor = breathRef.current.factor * agitationSway(m.agitation);
    const [dx, dy] = swayOffset(performance.now() - s.start, s.phases, factor);
    return [m.pos[0] + dx * s.swayAmp, m.pos[1] + dy * s.swayAmp];
  }

  /** Lower the scope without firing: the round goes on. */
  function cancelScope() {
    if (!scopeRef.current || scopeRef.current.firing) return;
    setScope(null);
    sfx.scopeOut();
  }

  function setPower(p: number) {
    setPowerState(p);
    setNumber("scope-power", p);
    const s = scopeRef.current;
    if (s && !s.firing) setScope({ ...s, zoom: Math.min(MAX_SCOPE_ZOOM, s.baseK * p) });
  }

  function stepPower(dir: 1 | -1) {
    const i = SCOPE_POWERS.indexOf(power);
    const next = SCOPE_POWERS[Math.min(SCOPE_POWERS.length - 1, Math.max(0, (i < 0 ? 2 : i) + dir))];
    if (next !== power) {
      setPower(next);
      sfx.select();
    }
  }

  // Keys while scoped: Esc lowers the scope; Shift or Space holds breath.
  useEffect(() => {
    if (!scope) return;
    const isHoldKey = (e: KeyboardEvent) => e.key === "Shift" || e.code === "Space";
    const down = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancelScope();
      else if (isHoldKey(e)) {
        e.preventDefault();
        wantHoldRef.current = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      if (isHoldKey(e)) wantHoldRef.current = false;
    };
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      wantHoldRef.current = false;
    };
  }, [!!scope]);

  // Shot clock: when time runs out, a raised scope fires where it points; otherwise the round is lost.
  const fireRef = useRef<(s: Scope) => void>(() => {});
  const deadline = snipe?.deadline;
  useEffect(() => {
    if (deadline === undefined) return;
    const id = setTimeout(() => {
      const s = scopeRef.current;
      if (s?.firing) return;
      if (s) fireRef.current(s);
      else snipeRef.current?.onTimeout();
    }, Math.max(0, deadline - performance.now()));
    return () => clearTimeout(id);
  }, [deadline]);

  // Step breath and sway every frame while aiming (stops once the shot is fired).
  useEffect(() => {
    if (!scope || scope.firing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const prev = breathRef.current;
      const dt = Math.min(0.1, (now - last) / 1000);
      const next = stepBreath(prev, dt, now, wantHoldRef.current, now - scope.start);
      last = now;
      // The barrel chases the finger (scopeRef: the aim changes between frames).
      const s = scopeRef.current;
      if (s) motionRef.current = stepAim(motionRef.current, s.aim, dt);
      if (!prev.holding && next.holding) sfx.breathIn();
      if (now < next.exhaustedUntil && now >= prev.exhaustedUntil) {
        sfx.gasp();
        vibrate([20, 40, 20]);
      } else if (prev.holding && !next.holding) sfx.breathOut();
      breathRef.current = next;
      setFrame((f) => f + 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scope?.start, scope?.firing]);

  function onPointerUp(e: React.PointerEvent<SVGSVGElement>) {
    if (!scope || scope.firing || e.pointerId !== scope.pointerId) return;
    if (scope.overCancel) return cancelScope();
    if (performance.now() - scope.start < SCOPE_IN_MS) {
      setScope(null);
      setTip("Hold to aim · release to fire");
      return;
    }
    fire(scope);
  }

  function onPointerCancel(e: React.PointerEvent<SVGSVGElement>) {
    if (scope && !scope.firing && e.pointerId === scope.pointerId) setScope(null);
  }

  // While scoped, the wheel steps the scope power (outside the scope it zooms the map via d3).
  const wheelAcc = useRef(0);
  function onWheel(e: React.WheelEvent<SVGSVGElement>) {
    if (!scope || scope.firing) return;
    wheelAcc.current += e.deltaY;
    if (Math.abs(wheelAcc.current) < 80) return;
    stepPower(wheelAcc.current < 0 ? 1 : -1);
    wheelAcc.current = 0;
  }

  fireRef.current = fire;
  function fire(s: Scope) {
    const shot = snipe;
    // The bullet goes where the crosshair is right now, sway included.
    const fired: Scope = { ...s, firing: true, shotAim: effectiveAim(s) };
    setScope(fired);
    sfx.shot();
    vibrate([25, 30, 70]);
    shake(9);
    const at = region.invert(fired.shotAim!);
    const firedAt = performance.now();
    setTimeout(() => {
      // Hand the scope's view to d3-zoom so the camera flies out from exactly here.
      if (zoomRef.current) {
        select(svgRef.current!).call(zoomRef.current.transform, scopeTransform({ ...fired, aim: fired.shotAim! }, 1, t));
      }
      setScope(null);
      if (at && shot) shot.onShot(at, firedAt);
    }, 300);
  }

  const swayedAim = scope ? effectiveAim(scope) : null;
  const view = scope ? scopeTransform({ ...scope, aim: swayedAim! }, scopeIn, t) : t;
  const breath = breathRef.current;

  const place = (c: City) => {
    const p = region.project(c);
    return p ? (view.apply(p) as [number, number]) : null;
  };

  const touch = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;

  return (
    <div className="map-box">
      <svg
        ref={svgRef}
        className="map"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Blank map of the ${region.name}`}
        style={{ "--u": 1 / k } as CSSProperties}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onWheel={onWheel}
        onContextMenu={(e) => snipe && e.preventDefault()}
        data-snipe={snipe ? "" : undefined}
      >
        {/* Uniform dot texture, shown only in the scope: it reveals nothing about where
            things are, but gives inland views something to move against while aiming. */}
        <defs>
          <pattern id="scope-texture" width={5} height={5} patternUnits="userSpaceOnUse">
            <rect width={5} height={5} className="land-fill" />
            <circle cx={2.5} cy={2.5} r={0.45} className="land-dot" />
          </pattern>
        </defs>
        <g transform={view.toString()}>
          <path
            className="land"
            d={region.landPath}
            vectorEffect="non-scaling-stroke"
            fill={scope ? "url(#scope-texture)" : undefined}
          />
        </g>

        {/* Markers sit outside the zoomed group so they stay the same size while zooming. */}
        {markers.map((m) => {
          const tp = place(m.target);
          const gp = m.guess ? place(m.guess) : null;
          const rp = m.rival ? place(m.rival) : null;
          if (!tp) return null;
          const style = { "--d": `${m.delay ?? 0}s` } as CSSProperties;
          return (
            <g key={m.target.label + (m.delay !== undefined ? "-s" : "")} style={style} className={m.tone ? `tone-${m.tone}` : undefined}>
              {gp && (
                <>
                  <line className="guess-line-glow" x1={gp[0]} y1={gp[1]} x2={tp[0]} y2={tp[1]} pathLength={1} strokeWidth={u(9)} />
                  <line className="guess-line" x1={gp[0]} y1={gp[1]} x2={tp[0]} y2={tp[1]} pathLength={1} strokeWidth={u(3)} />
                  <g transform={`translate(${gp[0]},${gp[1]})`}>
                    {m.guessStyle === "shot" ? <ShotHole u={u} /> : <circle className="guess-dot" r={u(7)} strokeWidth={u(2.5)} />}
                  </g>
                </>
              )}
              {rp && (
                <g className="rival">
                  <line className="guess-line rival-line" x1={rp[0]} y1={rp[1]} x2={tp[0]} y2={tp[1]} pathLength={1} strokeWidth={u(2.5)} />
                  <g transform={`translate(${rp[0]},${rp[1]})`}>
                    <ShotHole u={u} />
                  </g>
                  {/* Below the hole, so it doesn't collide with the target's label above. */}
                  {m.rivalLabel && <Label at={[rp[0], rp[1] + 34 / k]} text={m.rivalLabel} k={k} width={W} />}
                </g>
              )}
              <g transform={`translate(${tp[0]},${tp[1]})`}>
                {gp && m.tone && <Impact u={u} tone={m.tone} />}
                <g className="pin-drop">
                  {m.pulse && <circle className="pin-pulse" r={u(9)} />}
                  <circle className="pin-shock" r={u(9)} strokeWidth={u(3)} />
                  <g className={gp ? "pin-boing" : undefined}>
                    <circle className="pin" r={u(9)} strokeWidth={u(3)} />
                    <circle className="pin-core" r={u(3)} />
                  </g>
                </g>
              </g>
              {m.labels && gp && m.guessStyle !== "shot" && m.guess!.label !== m.target.label && (
                <Label at={gp} text={m.guess!.label} k={k} width={W} />
              )}
              {m.labels && <Label at={tp} text={m.target.label} k={k} width={W} strong />}
            </g>
          );
        })}
      </svg>

      {!snipe && (
        <div className="zoom-controls">
          <button aria-label="Zoom in" onClick={() => zoomBy(2)}>+</button>
          <button aria-label="Zoom out" onClick={() => zoomBy(0.5)}>−</button>
          {t.k > 1.01 && (
            <button aria-label="Show whole map" className="zoom-reset" onClick={resetZoom}>⤢</button>
          )}
        </div>
      )}
      {hint && showHint && !snipe && <div className="zoom-hint">{touch ? "Pinch to zoom" : "Scroll to zoom · drag to pan"}</div>}
      {snipe && !scope && (
        <div className={tip ? "zoom-hint snipe-hint nudge" : "zoom-hint snipe-hint"} key={tip ?? "idle"}>
          {tip ?? (touch ? "Hold to aim · 2nd finger 🫁 steadies" : "Hold mouse to aim · Shift steadies")}
        </div>
      )}
      {snipe && !scope && (
        <div className="snipe-controls">
          <PowerControl power={power} onStep={stepPower} className="power-idle" />
          {t.k > 1.01 && (
            <button className="snipe-reset zoom-reset" aria-label="Show whole map" onClick={resetZoom}>⤢</button>
          )}
        </div>
      )}
      {scope && snipe && (
        <ScopeOverlay
          center={toBox(scope.center)}
          radius={scopeRadius()}
          target={snipe.target}
          timeLeft={snipe.deadline - performance.now()}
          firing={scope.firing}
          overCancel={scope.overCancel}
          cancelRef={cancelRef}
          onCancel={cancelScope}
          power={<PowerControl power={power} onStep={stepPower} className="power-scope" />}
          breath={{
            stamina: breath.stamina,
            holding: breath.holding,
            exhausted: performance.now() < breath.exhaustedUntil,
          }}
          shaky={motionRef.current.agitation > 0.45}
          touch={!!touch}
          onSteady={(on) => (wantHoldRef.current = on)}
          minimap={{
            width: W,
            height: H,
            landPath: region.landPath,
            aim: swayedAim!,
            // Lens radius in unzoomed map units.
            radius: scopeRadius() / (k * scope.zoom),
          }}
        />
      )}
    </div>
  );
}

/**
 * Scope power: − 4× +. Buttons act on pointerdown so a second finger can tap them while
 * the first one holds the scope.
 */
function PowerControl({ power, onStep, className }: { power: number; onStep(dir: 1 | -1): void; className: string }) {
  const press = (dir: 1 | -1) => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onStep(dir);
  };
  return (
    <div className={`power ${className}`}>
      <span className="power-label">Scope</span>
      <button aria-label="More scope zoom" onPointerDown={press(1)}>+</button>
      <span className="power-value">{power}×</span>
      <button aria-label="Less scope zoom" onPointerDown={press(-1)}>−</button>
    </div>
  );
}

function isOver(el: Element | null, x: number, y: number, slop: number) {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return x >= r.left - slop && x <= r.right + slop && y >= r.top - slop && y <= r.bottom + slop;
}

/** Bullet hole with a reticle ring, marking where a City Snipe shot landed. */
function ShotHole({ u }: { u: (px: number) => number }) {
  return (
    <g className="shot-hole">
      <circle className="shot-ring" r={u(12)} strokeWidth={u(2)} />
      {[0, 90, 180, 270].map((a) => (
        <line key={a} className="shot-tick" x1={0} y1={-u(9)} x2={0} y2={-u(16)} strokeWidth={u(2)} transform={`rotate(${a})`} />
      ))}
      <circle className="shot-core" r={u(5)} strokeWidth={u(2)} />
    </g>
  );
}

/** The scope's camera: zoomed in with the aim point under the crosshair. `p` eases in from `from`. */
function scopeTransform(s: Scope, p: number, from: ZoomTransform): ZoomTransform {
  const e = 1 - (1 - p) ** 3;
  const kk = from.k + (s.zoom - from.k) * e;
  const start = from.apply(s.aim);
  const x = start[0] + (s.center[0] - start[0]) * e;
  const y = start[1] + (s.center[1] - start[1]) * e;
  return zoomIdentity.translate(x - s.aim[0] * kk, y - s.aim[1] * kk).scale(kk);
}

/** 0→1 over `ms` after `start`, re-rendering every frame until done. */
function useProgress(start: number | null, ms: number) {
  const [, setFrame] = useState(0);
  useEffect(() => {
    if (start === null) return;
    let raf = 0;
    const tick = () => {
      setFrame((f) => f + 1);
      if (performance.now() - start < ms) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [start, ms]);
  if (start === null) return 0;
  return reducedMotion() ? 1 : Math.min(1, (performance.now() - start) / ms);
}

/** Rings and rays bursting out of the target when the guess lands. */
function Impact({ u, tone }: { u: (px: number) => number; tone: Rating["tone"] }) {
  const big = tone === "gold" || tone === "great" || tone === "good";
  return (
    <g className="impact" aria-hidden>
      <circle className="impact-ring" r={u(12)} strokeWidth={u(4)} />
      <circle className="impact-ring late" r={u(12)} strokeWidth={u(2.5)} />
      {big &&
        Array.from({ length: 12 }, (_, i) => (
          // Rotation lives on a wrapper: the ray's own CSS animation replaces its transform.
          <g key={i} transform={`rotate(${i * 30})`}>
            <line
              className="impact-ray"
              x1={0} y1={-u(16)} x2={0} y2={-u(tone === "gold" ? 46 : 34)}
              strokeWidth={u(3.5)}
            />
          </g>
        ))}
    </g>
  );
}

function Label({ at, text, k, width, strong }: {
  at: [number, number]; text: string; k: number; width: number; strong?: boolean;
}) {
  // Right of the pin; left of it when that would run off the right edge; centered above it
  // (kept on the map) when it fits on neither side, as long world labels can on a phone.
  const approxWidth = (text.length * (strong ? 15 : 13) * 0.6 + 14) / k;
  const fitsRight = at[0] + approxWidth <= width;
  const fitsLeft = at[0] - approxWidth >= 0;
  const side = fitsRight ? "right" : fitsLeft ? "left" : "above";
  const half = approxWidth / 2;
  const x =
    side === "right"
      ? at[0] + 14 / k
      : side === "left"
        ? at[0] - 14 / k
        : Math.min(width - half, Math.max(half, at[0]));
  return (
    <text
      className={strong ? "map-label strong" : "map-label"}
      x={x}
      y={at[1] - (side === "above" ? 22 : 12) / k}
      fontSize={(strong ? 15 : 13) / k}
      strokeWidth={4 / k}
      textAnchor={side === "right" ? "start" : side === "left" ? "end" : "middle"}
    >
      {text}
    </text>
  );
}

/** Zoom/pan that frames every point with some margin, kept inside the map. */
function fitTransform(pts: [number, number][], W: number, H: number): ZoomTransform {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.max(1, Math.min(MAX_FIT_ZOOM, 0.6 * Math.min(W / (x1 - x0 || 1), H / (y1 - y0 || 1))));
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const tx = clamp(W / 2 - k * ((x0 + x1) / 2), W - W * k, 0);
  const ty = clamp(H / 2 - k * ((y0 + y1) / 2), H - H * k, 0);
  return zoomIdentity.translate(tx, ty).scale(k);
}

function usePixelScale(ref: React.RefObject<SVGSVGElement | null>, w: number, h: number) {
  const [k, setK] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width && r.height) setK(Math.min(r.width / w, r.height / h));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, w, h]);
  return k;
}
