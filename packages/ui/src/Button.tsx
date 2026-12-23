import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "danger";

const BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 text-[0.9375rem] font-medium disabled:opacity-60";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-accent font-semibold text-on-accent hover:bg-accent-strong",
  secondary: "border border-line bg-surface text-ink hover:bg-raised",
  danger: "border border-line bg-surface text-fail hover:bg-fail-soft",
};

/** The look of a button, also for a link. */
export function buttonClass(variant: ButtonVariant = "secondary", more = ""): string {
  return `${BASE} ${VARIANT[variant]} ${more}`;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  /** The action runs. The button waits and says so. */
  busy?: boolean;
  icon?: ReactNode;
};

export function Button({
  children,
  className = "",
  variant = "secondary",
  type = "button",
  busy = false,
  disabled,
  icon,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={buttonClass(variant, `${busy ? "animate-pulse" : ""} ${className}`)}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
