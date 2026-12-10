"use client";

import Link from "next/link";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileText,
  Info,
  Plus,
  UploadCloud,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ---------------------------------------------------------------------------
 * 1. Toasts Empilhados
 * ------------------------------------------------------------------------- */

type ToastTone = "success" | "error" | "info";

type ToastItem = {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
};

type ToastContextValue = {
  toast: (input: {
    title: string;
    description?: string;
    tone?: ToastTone;
  }) => void;
};

const ToastContext = createContext<ToastContextValue>({
  toast: () => undefined,
});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    ({
      title,
      description,
      tone = "info",
    }: {
      title: string;
      description?: string;
      tone?: ToastTone;
    }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setItems((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      setTimeout(() => dismiss(id), 4200);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 right-4 z-50 flex w-full max-w-sm flex-col gap-2.5 lg:bottom-5"
      >
        {items.map((item) => {
          const Icon =
            item.tone === "success"
              ? CheckCircle2
              : item.tone === "error"
                ? AlertCircle
                : Info;
          const iconColor =
            item.tone === "success"
              ? "text-[color:var(--success)]"
              : item.tone === "error"
                ? "text-[color:var(--danger)]"
                : "text-[color:var(--brand)]";

          return (
            <div
              key={item.id}
              role="status"
              className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-border-strong bg-bg-elevated/95 p-3.5 shadow-soft backdrop-blur-xl transition-all duration-200"
            >
              <Icon className={cn("mt-0.5 h-4.5 w-4.5 shrink-0", iconColor)} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-fg">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-xs text-fg-muted">{item.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Fechar aviso"
                className="rounded-full p-1 text-fg-subtle transition hover:bg-surface-hover hover:text-fg"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

/* ---------------------------------------------------------------------------
 * 2. Cards Holofote (Spotlight Card & Link)
 * ------------------------------------------------------------------------- */

let spotlightRaf = 0;

function updateSpotlight(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== "mouse") return;
  if (spotlightRaf) return;
  const el = event.currentTarget;
  const clientX = event.clientX;
  const clientY = event.clientY;
  spotlightRaf = window.requestAnimationFrame(() => {
    spotlightRaf = 0;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${clientY - rect.top}px`);
  });
}

export function SpotlightCard({
  className,
  onPointerMove,
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      onPointerMove={(e) => {
        updateSpotlight(e);
        onPointerMove?.(e);
      }}
      className={cn(
        "spotlight-card rounded-card border border-border bg-surface shadow-soft transition hover:border-border-strong",
        className,
      )}
      {...props}
    />
  );
}

export function SpotlightLink({
  className,
  onPointerMove,
  ...props
}: ComponentProps<typeof Link>) {
  return (
    <Link
      onPointerMove={(e) => {
        updateSpotlight(e);
        onPointerMove?.(e);
      }}
      className={cn("spotlight-card", className)}
      {...props}
    />
  );
}

/* ---------------------------------------------------------------------------
 * 3. Upload por Arrastar (Drag & Drop sincronizado com FormData)
 * ------------------------------------------------------------------------- */

export function FileDropzone({
  name,
  accept = "image/png,image/jpeg,image/webp,application/pdf",
  label = "Arraste o arquivo aqui ou clique para escolher",
  hint = "PNG, JPG, WebP ou PDF até 8 MB",
  compact = false,
  disabled = false,
  onFileSelect,
}: {
  name?: string;
  accept?: string;
  label?: string;
  hint?: string;
  compact?: boolean;
  disabled?: boolean;
  onFileSelect?: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedName, setSelectedName] = useState<string | null>(null);

  function assignFile(file: File | null) {
    if (!inputRef.current) return;
    if (!file) {
      inputRef.current.value = "";
      setSelectedName(null);
      return;
    }
    const dt = new DataTransfer();
    dt.items.add(file);
    inputRef.current.files = dt.files;
    setSelectedName(
      `${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`,
    );
    onFileSelect?.(file);
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (disabled) return;
        const file = e.dataTransfer.files?.[0];
        if (file) assignFile(file);
      }}
      onClick={() => {
        if (!disabled) inputRef.current?.click();
      }}
      role="button"
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !disabled) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      className={cn(
        "group relative cursor-pointer rounded-xl border border-dashed transition",
        compact ? "px-3.5 py-3" : "px-4 py-5",
        dragging
          ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_12%,transparent)]"
          : "border-border-strong bg-bg-elevated hover:border-[color:var(--brand)] hover:bg-surface-hover",
        disabled && "pointer-events-none opacity-60",
      )}
    >
      <input
        ref={inputRef}
        type="file"
        name={name}
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0] ?? null;
          if (file) {
            setSelectedName(
              `${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`,
            );
            onFileSelect?.(file);
          } else {
            setSelectedName(null);
          }
        }}
      />

      {selectedName ? (
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="flex min-w-0 items-center gap-2 font-medium text-fg">
            <FileText className="h-4 w-4 shrink-0 text-[color:var(--success)]" aria-hidden />
            <span className="truncate">{selectedName}</span>
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              assignFile(null);
            }}
            aria-label="Remover arquivo selecionado"
            className="rounded-full p-1 text-fg-subtle hover:bg-surface hover:text-fg"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ) : (
        <div
          className={cn(
            "flex items-center gap-3",
            compact ? "text-left" : "flex-col text-center",
          )}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-[color:var(--brand)] transition group-hover:scale-105">
            <UploadCloud className="h-4.5 w-4.5" aria-hidden />
          </span>
          <div>
            <p className="text-xs font-medium text-fg sm:text-sm">{label}</p>
            {hint && <p className="mt-0.5 text-[11px] text-fg-subtle">{hint}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * 4. Janela Modal Acessível + Segurar para Confirmar
 * ------------------------------------------------------------------------- */

export function ConfirmModal({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  children: ReactNode;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="ring-gradient w-full max-w-md rounded-card border border-border-strong bg-bg-elevated p-6 shadow-soft"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 id={titleId} className="font-display text-lg font-semibold text-fg">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="rounded-full p-1 text-fg-subtle transition hover:bg-surface-hover hover:text-fg"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <p className="mt-2 text-sm text-fg-muted">{description}</p>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export function HoldToConfirmButton({
  onConfirmed,
  disabled,
  label = "Segure para liberar pagamento",
  holdingLabel = "Mantenha pressionado...",
  durationMs = 1300,
}: {
  onConfirmed: () => void;
  disabled?: boolean;
  label?: string;
  holdingLabel?: string;
  durationMs?: number;
}) {
  const [progress, setProgress] = useState(0);
  const frameRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  const triggeredRef = useRef(false);

  function cancelHold() {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    startRef.current = null;
    if (!triggeredRef.current) setProgress(0);
  }

  function startHold() {
    if (disabled) return;
    triggeredRef.current = false;
    startRef.current = performance.now();

    function step(now: number) {
      if (!startRef.current) return;
      const ratio = Math.min(1, (now - startRef.current) / durationMs);
      setProgress(ratio * 100);
      if (ratio >= 1) {
        triggeredRef.current = true;
        startRef.current = null;
        onConfirmed();
        return;
      }
      frameRef.current = requestAnimationFrame(step);
    }

    frameRef.current = requestAnimationFrame(step);
  }

  useEffect(() => () => cancelHold(), []);

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.repeat) startHold();
      }}
      onKeyUp={cancelHold}
      className="relative h-12 w-full select-none overflow-hidden rounded-pill border border-border-strong bg-surface font-medium text-fg shadow-soft transition disabled:opacity-50"
    >
      <span
        style={{ width: `${progress}%` }}
        className="gradient-brand pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-75"
        aria-hidden
      />
      <span
        className={cn(
          "relative z-10 text-sm font-semibold transition",
          progress > 45 ? "text-white" : "text-fg",
        )}
      >
        {progress > 0 && progress < 100 ? holdingLabel : label}
      </span>
    </button>
  );
}

/* ---------------------------------------------------------------------------
 * 5. Etapas Horizontais (Trilha da Custódia Animada)
 * ------------------------------------------------------------------------- */

export function HorizontalStepper({
  steps,
  currentIndex,
}: {
  steps: readonly { key: string; label: string }[];
  currentIndex: number;
}) {
  return (
    <ol className="mt-8 flex items-center justify-between gap-1 sm:gap-2">
      {steps.map((step, index) => {
        const completed = index < currentIndex;
        const current = index === currentIndex;
        const active = index <= currentIndex;

        return (
          <li
            key={step.key}
            className="flex flex-1 items-center last:flex-initial"
          >
            <div className="flex flex-col items-center gap-2">
              <span
                className={cn(
                  "relative flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition",
                  active
                    ? "gradient-brand text-white shadow-soft"
                    : "border border-border bg-surface text-fg-subtle",
                )}
              >
                {current && (
                  <span
                    className="absolute -inset-1 animate-ping rounded-full bg-[color:var(--brand)] opacity-25"
                    aria-hidden
                  />
                )}
                {completed ? (
                  <Check className="h-4 w-4" aria-hidden />
                ) : (
                  index + 1
                )}
              </span>
              <span
                className={cn(
                  "text-[11px] sm:text-xs",
                  active ? "font-semibold text-fg" : "text-fg-subtle",
                )}
              >
                {step.label}
              </span>
            </div>

            {index < steps.length - 1 && (
              <div className="mx-2 mb-5 h-0.5 flex-1 overflow-hidden rounded-full bg-border sm:mx-3">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    index < currentIndex
                      ? "w-full gradient-brand"
                      : index === currentIndex
                        ? "w-1/2 gradient-brand"
                        : "w-0",
                  )}
                />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/* ---------------------------------------------------------------------------
 * 6. FAQ Minimalista com Mais Giratório
 * ------------------------------------------------------------------------- */

export function AccordionFAQ({
  items,
}: {
  items: { question: string; answer: string }[];
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="divide-y divide-border rounded-card border border-border bg-surface px-5 sm:px-7">
      {items.map((item, index) => {
        const isOpen = openIndex === index;
        return (
          <div key={item.question} className="py-5">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenIndex(isOpen ? null : index)}
              className="flex w-full items-center justify-between gap-4 text-left"
            >
              <span className="font-display text-base font-medium text-fg sm:text-lg">
                {item.question}
              </span>
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-bg-elevated text-fg transition-transform duration-300",
                  isOpen && "rotate-45 border-[color:var(--brand)] text-[color:var(--brand)]",
                )}
                aria-hidden
              >
                <Plus className="h-4 w-4" />
              </span>
            </button>
            <div
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
                isOpen
                  ? "mt-3 grid-rows-[1fr] opacity-100"
                  : "grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="overflow-hidden">
                <p className="max-w-3xl text-sm leading-relaxed text-fg-muted">
                  {item.answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
