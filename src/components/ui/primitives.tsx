import type { ComponentProps, ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-card border border-border bg-surface shadow-soft",
        className,
      )}
      {...props}
    />
  );
}

type Tone = "neutral" | "brand" | "info" | "success" | "warn" | "danger";

const toneClasses: Record<Tone, string> = {
  neutral: "bg-surface-hover text-fg-muted border-border",
  brand:
    "bg-[color-mix(in_srgb,var(--brand)_16%,transparent)] text-[color:var(--brand)] border-[color-mix(in_srgb,var(--brand)_35%,transparent)]",
  info: "bg-[color-mix(in_srgb,var(--info)_16%,transparent)] text-[color:var(--info)] border-[color-mix(in_srgb,var(--info)_35%,transparent)]",
  success:
    "bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-[color:var(--success)] border-[color-mix(in_srgb,var(--success)_35%,transparent)]",
  warn: "bg-[color-mix(in_srgb,var(--warning)_18%,transparent)] text-[color:var(--warning)] border-[color-mix(in_srgb,var(--warning)_35%,transparent)]",
  danger:
    "bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-[color:var(--danger)] border-[color-mix(in_srgb,var(--danger)_35%,transparent)]",
};

export function Badge({
  tone = "neutral",
  className,
  ...props
}: ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-xs font-medium",
        toneClasses[tone],
        className,
      )}
      {...props}
    />
  );
}

/** Selo de transparência: marca tudo que foi gerado ou assistido por IA. */
export function AiBadge({
  className,
  label = "IA",
  title = "Informação gerada com apoio de inteligência artificial",
}: {
  className?: string;
  label?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "ring-gradient inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-pill bg-bg-elevated px-2 py-0.5 text-[11px] font-semibold tracking-wide text-fg",
        className,
      )}
    >
      <Sparkles className="h-3 w-3 text-[color:var(--brand)]" aria-hidden />
      {label}
    </span>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-xl border border-border bg-bg-elevated px-3.5 text-sm text-fg placeholder:text-fg-subtle transition focus:border-[color:var(--brand)] focus:outline-none",
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "w-full rounded-xl border border-border bg-bg-elevated px-3.5 py-3 text-sm text-fg placeholder:text-fg-subtle transition focus:border-[color:var(--brand)] focus:outline-none",
        className,
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-11 w-full rounded-xl border border-border bg-bg-elevated px-3 text-sm text-fg transition focus:border-[color:var(--brand)] focus:outline-none",
        className,
      )}
      {...props}
    />
  );
}

export function Label({ className, ...props }: ComponentProps<"label">) {
  return (
    <label
      className={cn("mb-1.5 block text-sm font-medium text-fg", className)}
      {...props}
    />
  );
}

export function Field({
  label,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <Label>
        {label}
        {required && <span className="ml-0.5 text-[color:var(--danger)]">*</span>}
      </Label>
      {children}
      {hint && !error && (
        <p className="mt-1.5 text-xs text-fg-subtle">{hint}</p>
      )}
      {error && (
        <p className="mt-1.5 text-xs text-[color:var(--danger)]">{error}</p>
      )}
    </div>
  );
}

export function SectionTitle({
  title,
  description,
  action,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
          {title}
        </h2>
        {description && (
          <p className="mt-1.5 max-w-2xl text-sm text-fg-muted">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-card border border-dashed border-border bg-bg-elevated px-6 py-12 text-center">
      {icon && (
        <div className="mx-auto mb-3 text-fg-subtle" aria-hidden>
          {icon}
        </div>
      )}
      <p className="font-medium text-fg">{title}</p>
      {description && (
        <p className="mx-auto mt-1.5 max-w-md text-sm text-fg-muted">
          {description}
        </p>
      )}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function Avatar({
  name,
  size = 36,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <span
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      className={cn(
        "gradient-brand inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white",
        className,
      )}
      aria-hidden
    >
      {letters || "?"}
    </span>
  );
}
