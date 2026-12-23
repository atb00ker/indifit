/** The mark of Indifit, in the colors of the theme. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <rect
        x="2"
        y="2"
        width="22"
        height="28"
        rx="2"
        className="fill-surface stroke-ink"
        strokeWidth="2.5"
      />
      <path d="M6 9h14M6 14h14M6 19h9" className="stroke-ink" strokeWidth="2.5" />
      <circle cx="23" cy="22" r="6" className="fill-accent" />
      <path d="M27 26l3.5 3.5" className="stroke-accent" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
