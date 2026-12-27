const COCOA = "#7A3E12";
const CREAM = "#FBE3B0";
const SEAM = "#E9BC6A";
const HONEY = "#F2A93B";
const ROW = "#FFF8E8";

/** The mark of Indifit, in its own colors on every theme. Drawn from `docs/brand/logo/svg/indifit-icon.svg`. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" fill="none" aria-hidden="true" className={className}>
      <path
        d="M10 14l6-9 6 9 6-9 6 9 6-9 6 9 6-9 6 9 6-9 6 9 6-9 6 9 6-9 6 9 6-9 6 9 6-9 6 9v100l-6 9-6-9-6 9-6-9-6 9-6-9-6 9-6-9-6 9-6-9-6 9-6-9-6 9-6-9-6 9-6-9-6 9-6-9z"
        fill={CREAM}
      />
      <path d="M10 24h108v4H10zM10 103h108v4H10z" fill={SEAM} />
      <path d="M80 82l14 14" stroke={COCOA} strokeWidth="12" strokeLinecap="round" />
      <circle cx="58" cy="60" r="29" fill="#FFF" />
      <g transform="translate(35.28 37.28) scale(.355)">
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
        <circle cx="100" cy="20" r="17" fill="#FFF" />
        <circle cx="116" cy="40" r="14" fill="#FFF" />
        <circle cx="122" cy="60" r="8" fill="#FFF" />
        <rect x="31" y="36" width="39.68" height="16" rx="3" fill={ROW} />
        <rect x="31" y="60" width="64" height="11" rx="3" fill={ROW} />
        <rect x="31" y="79" width="38.4" height="11" rx="3" fill={ROW} />
        <rect x="74.52" y="79" width="20.48" height="11" rx="3" fill={HONEY} />
      </g>
      <circle cx="58" cy="60" r="29" stroke={COCOA} strokeWidth="7" />
    </svg>
  );
}
