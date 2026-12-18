import { useEffect, useRef, useState } from "react";

interface Opts {
  duration?: number;
  delay?: number;
  /** Start from 0 instead of the previously shown value. */
  fromZero?: boolean;
  onTick?(progress: number): void;
  onDone?(): void;
}

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/** Rolls a number up to `target` like an arcade score counter. */
export function useCountUp(target: number, { duration = 800, delay = 0, fromZero, onTick, onDone }: Opts = {}) {
  const [value, setValue] = useState(fromZero ? 0 : target);
  const shown = useRef(value);
  const cbs = useRef({ onTick, onDone });
  cbs.current = { onTick, onDone };

  useEffect(() => {
    const from = fromZero ? 0 : shown.current;
    if (from === target) {
      cbs.current.onDone?.();
      return;
    }
    if (reducedMotion()) {
      shown.current = target;
      setValue(target);
      cbs.current.onDone?.();
      return;
    }
    let raf = 0;
    const start = performance.now() + delay;
    const frame = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const v = Math.round(from + (target - from) * easeOutCubic(t));
      shown.current = v;
      setValue(v);
      if (t > 0 && t < 1) cbs.current.onTick?.(t);
      if (t < 1) raf = requestAnimationFrame(frame);
      else cbs.current.onDone?.();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, delay, fromZero]);

  return value;
}

export function reducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}
