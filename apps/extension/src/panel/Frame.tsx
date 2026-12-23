import type { FrameMessage } from "@extension/messages";
import { searchAddress } from "@extension/server";
import { Logo } from "@indifit/ui";
import { type ReactNode, useEffect, useRef } from "react";
import { LuSearch, LuX } from "react-icons/lu";

/** The shop page around the alert. It learns the height and nothing else. */
const tell = (message: FrameMessage) => window.parent.postMessage(message, "*");

type FrameProps = { isAlert: boolean; server?: string; children: ReactNode };

export function Frame({ isAlert, server, children }: FrameProps) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = box.current;
    if (!isAlert || !element) return;
    const observer = new ResizeObserver(() =>
      tell({ indifit: "size", height: Math.ceil(element.getBoundingClientRect().height) })
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [isAlert]);

  return (
    <div
      ref={box}
      className={`bg-surface ${isAlert ? "rounded-lg border-2 border-ink" : "w-[25rem]"}`}
    >
      <header className="flex items-center gap-2 border-b border-line py-1 pr-1 pl-4">
        <Logo className="size-6" />
        <h1 className="flex-1 text-lg">Indifit</h1>
        {isAlert ? (
          <button
            type="button"
            aria-label="Close"
            onClick={() => tell({ indifit: "close" })}
            className="icon-button"
          >
            <LuX aria-hidden />
          </button>
        ) : server ? (
          <a
            href={searchAddress(server, "")}
            target="_blank"
            rel="noreferrer"
            aria-label="Search Indifit"
            className="icon-button"
          >
            <LuSearch aria-hidden />
          </a>
        ) : null}
      </header>
      <main className="space-y-3 p-4 text-[0.9375rem]">{children}</main>
    </div>
  );
}
