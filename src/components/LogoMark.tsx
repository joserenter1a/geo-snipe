/**
 * The Geo Snipe mark: a map pin with a sniper scope locked onto it. The scope uses the text
 * color (works in light and dark); public/pin.svg is the same drawing as the favicon.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden>
      <g className="logo-scope" fill="none" stroke="currentColor" strokeLinecap="round">
        <circle cx={32} cy={30} r={25} strokeWidth={3.5} />
        <path d="M2 30H17M47 30H62M32 1V15M32 53V63" strokeWidth={4} />
      </g>
      <g className="logo-pin">
        <path
          d="M32 50C28 43 21 38 21 30A11 11 0 1 1 43 30C43 38 36 43 32 50Z"
          fill="#ff5a4e"
          stroke="#c8352c"
          strokeWidth={1.5}
        />
        <circle cx={32} cy={30} r={4.2} fill="#fff" />
      </g>
    </svg>
  );
}
