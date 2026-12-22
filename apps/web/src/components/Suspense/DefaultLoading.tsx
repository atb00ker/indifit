import "@web/components/Suspense/loading.css";

/** A magnifier that reads the label of a pack, line by line. */
export function DefaultLoading() {
  return (
    <div role="status" className="app-loading flex min-h-[60vh] items-center justify-center">
      <svg viewBox="0 0 96 96" className="size-28" fill="none" aria-hidden="true">
        <rect x="16" y="8" width="56" height="80" rx="5" className="pack" />
        <path d="M26 22h36" className="line line-1 thick" />
        <path d="M26 36h36" className="line line-2" />
        <path d="M26 48h36" className="line line-3" />
        <path d="M26 60h36" className="line line-4" />
        <path d="M26 72h22" className="line line-5" />
        <g className="lens">
          <circle cx="40" cy="22" r="11" />
          <path d="M48 30l9 9" />
        </g>
      </svg>
      <span className="sr-only">Loading</span>
    </div>
  );
}
