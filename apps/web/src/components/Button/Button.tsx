import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";

type Variant = "primary" | "secondary" | "danger";

const BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 text-[0.9375rem] font-medium disabled:opacity-60";

const VARIANT: Record<Variant, string> = {
  primary: "bg-accent font-semibold text-on-accent hover:bg-accent-strong",
  secondary: "border border-line bg-surface text-ink hover:bg-raised",
  danger: "border border-line bg-surface text-fail hover:bg-fail-soft",
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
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
      className={`${BASE} ${VARIANT[variant]} ${busy ? "animate-pulse" : ""} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

/** A link that looks like a button, for the main ways to another page. */
export function ButtonLink({
  children,
  className = "",
  variant = "secondary",
  icon,
  ...rest
}: LinkProps & { variant?: Variant; icon?: ReactNode }) {
  return (
    <Link className={`${BASE} ${VARIANT[variant]} ${className}`} {...rest}>
      {icon}
      {children}
    </Link>
  );
}
