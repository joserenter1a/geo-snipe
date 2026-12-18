import { useEffect, useRef } from "react";
import { reducedMotion } from "./useCountUp";

interface Burst {
  x: number;
  y: number;
  count: number;
  /** Rain from the top of the screen instead of exploding from (x, y). */
  rain?: boolean;
}

const subscribers = new Set<(b: Burst) => void>();
const COLORS = ["#ff3b5c", "#ffb400", "#2bd96b", "#2f8cff", "#b84dff", "#ff7a1a", "#ffffff"];

export function confetti(b: Burst) {
  if (b.count <= 0 || reducedMotion()) return;
  subscribers.forEach((s) => s(b));
}

/** Burst out of the middle of an element (e.g. the score). */
export function confettiFrom(el: Element | null, count: number) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  confetti({ x: r.left + r.width / 2, y: r.top + r.height / 2, count });
}

export function shake(strength = 10) {
  if (reducedMotion()) return;
  const el = document.querySelector(".app");
  const s = strength;
  el?.animate(
    [
      { transform: "translate(0,0)" },
      { transform: `translate(${-s}px, ${s / 2}px) rotate(-1deg)` },
      { transform: `translate(${s}px, ${-s / 2}px) rotate(1deg)` },
      { transform: `translate(${-s * 0.6}px, ${s / 3}px)` },
      { transform: `translate(${s * 0.4}px, 0)` },
      { transform: "translate(0,0)" },
    ],
    { duration: 420, easing: "ease-out" },
  );
}

interface Particle {
  x: number; y: number; vx: number; vy: number;
  rot: number; vr: number; w: number; h: number;
  color: string; life: number; round: boolean;
}

/** One full-screen canvas that all confetti bursts draw into. */
export function ConfettiCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const c = canvas.getContext("2d")!;
    let particles: Particle[] = [];
    let raf = 0;
    let last = 0;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    addEventListener("resize", resize);

    const frame = (now: number) => {
      const dt = Math.min(2.5, (now - last) / 16.67 || 1);
      last = now;
      c.clearRect(0, 0, innerWidth, innerHeight);
      particles = particles.filter((p) => p.life > 0 && p.y < innerHeight + 40);
      for (const p of particles) {
        p.vx *= 0.985 ** dt;
        p.vy = p.vy * 0.985 ** dt + 0.32 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.life -= dt;
        c.save();
        c.globalAlpha = Math.min(1, p.life / 30);
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.color;
        if (p.round) {
          c.beginPath();
          c.arc(0, 0, p.w / 2, 0, Math.PI * 2);
          c.fill();
        } else {
          // Squash the width over time so the pieces look like they're flipping.
          c.fillRect(-p.w / 2, -p.h / 2, p.w * Math.cos(p.rot * 2), p.h);
        }
        c.restore();
      }
      raf = particles.length ? requestAnimationFrame(frame) : 0;
    };

    const onBurst = (b: Burst) => {
      for (let i = 0; i < b.count; i++) {
        const angle = b.rain ? Math.PI / 2 : Math.random() * Math.PI * 2;
        const speed = b.rain ? 2 + Math.random() * 3 : 6 + Math.random() * 12;
        particles.push({
          x: b.rain ? Math.random() * innerWidth : b.x,
          y: b.rain ? -20 - Math.random() * innerHeight * 0.5 : b.y,
          vx: Math.cos(angle) * speed * (b.rain ? 0.3 : 1),
          vy: Math.sin(angle) * speed - (b.rain ? 0 : 6),
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.4,
          w: 6 + Math.random() * 7,
          h: 8 + Math.random() * 8,
          color: COLORS[(Math.random() * COLORS.length) | 0],
          life: 140 + Math.random() * 90,
          round: Math.random() < 0.2,
        });
      }
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    subscribers.add(onBurst);
    return () => {
      subscribers.delete(onBurst);
      removeEventListener("resize", resize);
      cancelAnimationFrame(raf);
    };
  }, []);

  return <canvas ref={ref} className="confetti" aria-hidden />;
}
