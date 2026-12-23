import { type ButtonVariant, buttonClass } from "@indifit/ui";
import type { ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";

/** A link that looks like a button, for the main ways to another page. */
export function ButtonLink({
  children,
  className = "",
  variant,
  icon,
  ...rest
}: LinkProps & { variant?: ButtonVariant; icon?: ReactNode }) {
  return (
    <Link className={buttonClass(variant, className)} {...rest}>
      {icon}
      {children}
    </Link>
  );
}
