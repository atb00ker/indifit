import { type ReactNode, useEffect, useRef, useState } from "react";
import { LuEllipsis } from "react-icons/lu";

/** A button with a list of links and actions. A click anywhere else and Escape close it. */
export function Menu({ label, children }: { label: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      root.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", onEscape);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`icon-button ${open ? "bg-active" : ""}`}
      >
        <LuEllipsis aria-hidden />
      </button>
      {open ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: closes after a choice, which is a button or a link of its own
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter on the choice also clicks
        <div
          onClick={() => setOpen(false)}
          className="panel absolute top-full right-0 z-30 mt-1 w-56 p-1.5 shadow-xl"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
