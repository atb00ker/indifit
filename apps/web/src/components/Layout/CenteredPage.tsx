import type { ReactNode } from "react";

/** A message or a small form in the middle of the page. */
export function CenteredPage({
  children,
  className = "text-center",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="page flex min-h-[70vh] items-center justify-center py-10">
      <div className={`w-full max-w-md ${className}`}>{children}</div>
    </div>
  );
}
