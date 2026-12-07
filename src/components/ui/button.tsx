import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex max-w-full items-center justify-center gap-2 rounded-pill text-center font-medium leading-snug transition disabled:pointer-events-none disabled:opacity-50 sm:whitespace-nowrap";

const variants: Record<Variant, string> = {
  primary:
    "gradient-brand text-white shadow-soft hover:brightness-110 active:brightness-95",
  secondary:
    "bg-surface text-fg border border-border hover:bg-surface-hover hover:border-border-strong",
  outline:
    "border border-border-strong text-fg hover:bg-surface-hover",
  ghost: "text-fg-muted hover:text-fg hover:bg-surface-hover",
  danger:
    "bg-[color:var(--danger)] text-white hover:brightness-110 active:brightness-95",
};

const sizes: Record<Size, string> = {
  sm: "min-h-9 px-4 py-1.5 text-sm",
  md: "min-h-11 px-5 py-2 text-sm",
  lg: "min-h-12 px-5 py-2.5 text-sm sm:px-7 sm:text-base",
};

export function buttonClasses(
  variant: Variant = "primary",
  size: Size = "md",
  className?: string,
) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return (
    <button className={buttonClasses(variant, size, className)} {...props} />
  );
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
}) {
  return (
    <Link className={buttonClasses(variant, size, className)} {...props}>
      {children}
    </Link>
  );
}
