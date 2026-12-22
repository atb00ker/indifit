import { errorMessage } from "@web/api/client";
import { Button } from "@web/components/Button/Button";
import type { ReactNode } from "react";

/** Something that waits for a person. */
export function WaitNotice({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-dashed border-wait-line bg-wait-panel px-4 py-3 text-[0.9375rem]">
      {label ? (
        <span className="rounded bg-wait-soft px-2 py-0.5 text-[0.8125rem] font-semibold text-wait">
          {label}
        </span>
      ) : null}
      <span className="min-w-0 flex-1 basis-60">{children}</span>
    </div>
  );
}

/** Why an action failed. Nothing while `children` is empty. */
export function Alert({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <div role="alert" className="rounded-md bg-fail-soft px-3 py-2.5 text-sm text-fail">
      {children}
    </div>
  );
}

/** An empty list, with the reason or what to do next. */
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-4 py-12 text-center">
      <h2 className="text-lg">{title}</h2>
      {children ? <div className="mt-2 text-muted">{children}</div> : null}
    </div>
  );
}

/** A part of the page that did not load. */
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div role="alert" className="px-4 py-12 text-center">
      <p>{errorMessage(error)}</p>
      <Button className="mt-4" onClick={onRetry}>
        Try Again
      </Button>
    </div>
  );
}

/** Rows that stand in for a list while it loads. */
export function Skeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" className="animate-pulse space-y-3 p-4">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, row) => row).map((row) => (
        <div key={row} className="h-12 rounded-md bg-raised" />
      ))}
    </div>
  );
}
