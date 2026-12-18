import type { CSSProperties, ReactNode, RefObject } from "react";

interface Props {
  /** Crosshair position in px inside the map box. */
  center: [number, number];
  radius: number;
  target: string;
  firing: boolean;
  /** The aiming pointer is over ✕: letting go will cancel. */
  overCancel: boolean;
  cancelRef: RefObject<HTMLButtonElement | null>;
  onCancel(): void;
  /** Scope power control (− 4× +). */
  power: ReactNode;
  /** Moving too fast: the aim is agitated. */
  shaky: boolean;
  /** Shot clock, ms remaining. */
  timeLeft: number;
  /** Hold-breath state: meter, holding, out of breath. */
  breath: { stamina: number; holding: boolean; exhausted: boolean };
  /** Touch devices hold the STEADY button; desktop uses Shift/Space. */
  touch: boolean;
  onSteady(on: boolean): void;
  minimap: {
    width: number;
    height: number;
    landPath: string;
    /** Aim point and lens radius in unzoomed map units. */
    aim: [number, number];
    radius: number;
  };
}

const MIL_DOTS = [-0.6, -0.45, -0.3, -0.15, 0.15, 0.3, 0.45, 0.6];

/**
 * Sniper scope drawn over the zoomed map: see-through dimmed surround, lens, reticle, HUD,
 * a minimap of where you're aiming, a ✕ to back out, and the muzzle flash.
 */
export function ScopeOverlay(props: Props) {
  const { center, radius, target, firing, overCancel, cancelRef, onCancel, power, minimap, breath, touch, onSteady, timeLeft, shaky } = props;
  const secs = Math.max(0, Math.ceil(timeLeft / 1000));
  const style = {
    "--cx": `${center[0]}px`,
    "--cy": `${center[1]}px`,
    "--r": `${radius}px`,
  } as CSSProperties;
  const cls = [
    "scope",
    firing && "firing",
    overCancel && "over-cancel",
    breath.holding && "steady",
    breath.exhausted && "winded",
    shaky && !breath.exhausted && "shaky",
    secs <= 5 && !firing && "hurry",
  ]
    .filter(Boolean)
    .join(" ");

  let hud: ReactNode = "RELEASE TO FIRE";
  if (firing) hud = timeLeft <= 0 ? "TIME! BANG!" : "BANG!";
  else if (overCancel) hud = "RELEASE TO CANCEL";
  else if (breath.exhausted) hud = "OUT OF BREATH";
  else if (shaky) hud = "TOO FAST · STEADY";
  else if (breath.holding) hud = "STEADY… FIRE!";

  return (
    <div className={cls} style={style}>
      <div className="scope-mask" />
      <div className="scope-lens" aria-hidden>
        <div className="scope-glare" />
        <div className="scope-line h" />
        <div className="scope-line v" />
        <div className="scope-post left" />
        <div className="scope-post right" />
        <div className="scope-post top" />
        <div className="scope-post bottom" />
        {MIL_DOTS.map((d) => (
          <span key={`h${d}`} className="scope-mil" style={{ left: `${50 + d * 50}%`, top: "50%" }} />
        ))}
        {MIL_DOTS.map((d) => (
          <span key={`v${d}`} className="scope-mil" style={{ left: "50%", top: `${50 + d * 50}%` }} />
        ))}
        <div className="scope-dot" />
        <div className="scope-burst" />
      </div>

      <div className="scope-hud scope-hud-top">
        <span className="scope-hud-label">TARGET</span> {target}
        <span className="scope-time">{secs}s</span>
      </div>
      <div className="scope-hud scope-hud-bottom">
        {hud}
      </div>

      <div className="scope-side">
        <button
          ref={cancelRef}
          className="scope-cancel"
          aria-label="Lower scope without firing"
          // pointerdown, so a second finger can tap it while the first holds the scope
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onCancel();
          }}
        >
          ✕
        </button>
        {power}
        <button
          className="scope-steady"
          aria-label="Hold breath to steady the scope"
          style={{ "--breath": breath.stamina } as CSSProperties}
          // Held with a second finger (touch) while the first one aims.
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            onSteady(true);
          }}
          onPointerUp={() => onSteady(false)}
          onPointerCancel={() => onSteady(false)}
        >
          <span className="steady-icon" aria-hidden>🫁</span>
          <span className="steady-label">{touch ? "HOLD" : "SHIFT"}</span>
        </button>
      </div>

      <svg className="scope-minimap" viewBox={`0 0 ${minimap.width} ${minimap.height}`} aria-hidden>
        <path d={minimap.landPath} className="minimap-land" />
        <circle
          className="minimap-lens"
          cx={minimap.aim[0]}
          cy={minimap.aim[1]}
          r={Math.max(minimap.radius, 14)}
        />
        <circle className="minimap-aim" cx={minimap.aim[0]} cy={minimap.aim[1]} r={9} />
      </svg>

      <div className="scope-flash" />
    </div>
  );
}
