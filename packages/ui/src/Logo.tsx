const COCOA = "#7A3E12";
const CREAM = "#FBE3B0";
const EDGE = "#C9904A";

/**
 * The small mark of Indifit, for sizes below 48 px, in its own colors on every theme. Drawn from
 * `docs/brand/logo/svg/indifit-icon-small.svg`.
 */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" fill="none" aria-hidden="true" className={className}>
      <path
        d="M10 14l10.8-9 10.8 9 10.8-9 10.8 9L64 5l10.8 9 10.8-9 10.8 9 10.8-9 10.8 9v100l-10.8 9-10.8-9-10.8 9-10.8-9L64 123l-10.8-9-10.8 9-10.8-9-10.8 9-10.8-9z"
        fill={CREAM}
        stroke={EDGE}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M84 84l16 16" stroke={COCOA} strokeWidth="15" strokeLinecap="round" />
      <circle cx="60" cy="60" r="33" fill="#FFF" />
      <g transform="translate(37.6 37.6) scale(.35)">
        <circle cx="64" cy="64" r="53" fill={COCOA} />
        {/* The scalloped edge: 20 round dots on a circle. */}
        <circle
          cx="64"
          cy="64"
          r="52"
          pathLength="20"
          stroke={COCOA}
          strokeWidth="19"
          strokeLinecap="round"
          strokeDasharray="0 1"
        />
        <circle cx="106" cy="22" r="32" fill="#FFF" />
      </g>
      <circle cx="60" cy="60" r="33" stroke={COCOA} strokeWidth="9" />
    </svg>
  );
}
