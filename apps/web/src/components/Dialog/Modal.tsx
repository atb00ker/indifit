import { Button } from "@web/components/Button/Button";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { LuX } from "react-icons/lu";

type ModalProps = {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  /** An action runs, so the dialog stays open. */
  busy?: boolean;
  /** The form holds changes, so closing asks first. */
  dirty?: boolean;
};

/**
 * A modal dialog, open for as long as it is rendered. The browser keeps the focus inside. On
 * phones it fills the screen.
 */
export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  wide = false,
  busy = false,
  dirty = false,
}: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pressed = useRef<EventTarget | null>(null);
  const titleId = useId();
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const opener = document.activeElement;
    dialog.current?.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  const close = () => {
    if (busy) return;
    if (dirty) setAsking(true);
    else onClose();
  };

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: a click on the backdrop is a shortcut, and Escape does the same
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // A file picker inside the dialog also sends `cancel`.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        close();
      }}
      onClose={(event) => {
        // The browser may close it on a second Escape, whatever `cancel` said.
        if (event.target !== event.currentTarget) return;
        if (busy || dirty) dialog.current?.showModal();
        else onClose();
      }}
      onPointerDown={(event) => {
        pressed.current = event.target;
      }}
      onClick={(event) => {
        // Not a drag that began in a field.
        if (event.target === dialog.current && pressed.current === dialog.current) close();
      }}
      className={`m-auto max-h-[calc(100dvh-4rem)] w-[calc(100vw-2rem)] flex-col rounded-xl bg-surface p-0 text-ink shadow-2xl open:flex max-sm:m-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:rounded-none ${wide ? "max-w-[61rem]" : "max-w-[45rem]"}`}
    >
      <header className="flex items-center gap-3 border-b-2 border-ink py-3 pr-3 pl-5">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-2xl">
            {title}
          </h2>
          {subtitle ? <p className="truncate text-sm text-muted">{subtitle}</p> : null}
        </div>
        <button
          type="button"
          aria-label="Close"
          className="icon-button"
          onClick={close}
          disabled={busy}
        >
          <LuX aria-hidden />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">{children}</div>
      {asking ? (
        <footer
          role="alert"
          className="flex flex-wrap items-center gap-2 border-t border-line bg-wait-panel p-3 pl-5"
        >
          <p className="min-w-40 flex-1 text-sm">Discard what you entered?</p>
          <Button autoFocus onClick={() => setAsking(false)}>
            Keep Editing
          </Button>
          <Button variant="danger" onClick={onClose}>
            Discard
          </Button>
        </footer>
      ) : footer ? (
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-raised p-3">
          {footer}
        </footer>
      ) : null}
    </dialog>
  );
}
