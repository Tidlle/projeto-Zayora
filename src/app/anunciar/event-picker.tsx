"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CalendarSearch, Check, Flame, Loader2, Search, X } from "lucide-react";

export type MarketPriceSample = {
  sector: string | null;
  ticketType: string;
  priceCents: number;
};

export type EventOption = {
  id: string;
  slug: string;
  title: string;
  imageUrl?: string | null;
  subtitle: string;
  city?: string;
  state?: string;
  boxOffice?: string | null;
  venueName?: string | null;
  dates?: string[];
  sectors?: string[];
  categories?: string[];
  marketPrices?: MarketPriceSample[];
};

export function EventPicker({
  initial,
  initialQuery = "",
  onEventChange,
}: {
  initial?: EventOption | null;
  initialQuery?: string;
  onEventChange?: (event: EventOption | null) => void;
}) {
  const [selected, setSelected] = useState<EventOption | null>(initial ?? null);
  const [term, setTerm] = useState(initial ? "" : initialQuery);
  const [focused, setFocused] = useState(
    Boolean(!initial && initialQuery.trim().length > 0),
  );
  const [options, setOptions] = useState<EventOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [resolvedQuery, setResolvedQuery] = useState<string | null>(null);

  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (!boxRef.current?.contains(e.target as Node)) {
        setFocused(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Busca eventos oficiais ativos + lista "Em alta" ao focar com termo vazio
  useEffect(() => {
    if (selected) return;
    const currentQuery = term.trim();
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(
          `/api/eventos/buscar?q=${encodeURIComponent(currentQuery)}`,
          { signal: controller.signal },
        );
        if (response.ok) {
          const data = (await response.json()) as EventOption[];
          setOptions(data);
          setResolvedQuery(currentQuery);
        }
      } catch {
        // Ignorado em abort
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 200);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [term, selected]);

  function chooseExisting(option: EventOption) {
    setSelected(option);
    setFocused(false);
    onEventChange?.(option);
  }

  function clearSelection() {
    setSelected(null);
    onEventChange?.(null);
  }

  if (selected) {
    return (
      <div>
        <input type="hidden" name="eventId" value={selected.id} />
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[color-mix(in_srgb,var(--brand)_35%,transparent)] bg-[color-mix(in_srgb,var(--brand)_10%,transparent)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            {selected.imageUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={selected.imageUrl}
                alt={selected.title}
                className="h-11 w-11 shrink-0 rounded-lg border border-border object-cover"
              />
            ) : (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-bg-elevated text-[color:var(--brand)]">
                <CalendarSearch className="h-4 w-4" aria-hidden />
              </span>
            )}
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 font-medium text-fg">
                <Check className="h-4 w-4 shrink-0 text-[color:var(--brand)]" aria-hidden />
                <span className="truncate">{selected.title}</span>
              </p>
              <p className="mt-0.5 truncate text-xs text-fg-muted">
                {selected.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={clearSelection}
            aria-label="Limpar evento"
            className="shrink-0 rounded-full p-1 text-fg-subtle transition hover:bg-surface-hover hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  const trimmedTerm = term.trim();
  const isSearching = loading || resolvedQuery !== trimmedTerm;
  const showDropdown = focused && options.length > 0;
  const showNoResults =
    trimmedTerm.length > 0 && !isSearching && options.length === 0;

  return (
    <div ref={boxRef} className="relative">
      <div className="flex h-11 items-center gap-2 rounded-xl border border-border bg-bg-elevated px-3.5 focus-within:border-[color:var(--brand)]">
        <Search className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden />
        <input
          value={term}
          onFocus={() => setFocused(true)}
          onChange={(event) => {
            setTerm(event.target.value);
            setFocused(true);
          }}
          placeholder="Busque pelo evento, cidade ou local..."
          aria-label="Buscar evento"
          className="min-w-0 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle"
        />
        {term.length > 0 && !loading && (
          <button
            type="button"
            onClick={() => {
              setTerm("");
              setFocused(true);
            }}
            aria-label="Limpar busca"
            className="shrink-0 rounded-full p-1 text-fg-subtle transition hover:bg-surface-hover hover:text-fg"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        {loading && (
          <Loader2
            className="h-4 w-4 shrink-0 animate-spin text-fg-subtle"
            aria-hidden
          />
        )}
      </div>

      {showDropdown && (
        <div className="mt-2 overflow-hidden rounded-xl border border-border-strong bg-bg-elevated shadow-soft">
          {!trimmedTerm && (
            <p className="flex items-center gap-1.5 border-b border-border px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-[color:var(--brand)]">
              <Flame className="h-3.5 w-3.5" aria-hidden /> Em alta no Zayora
            </p>
          )}
          <ul className="max-h-64 overflow-y-auto">
            {options.map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  onClick={() => chooseExisting(option)}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-surface-hover"
                >
                  {option.imageUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={option.imageUrl}
                      alt={option.title}
                      className="h-11 w-11 shrink-0 rounded-lg border border-border object-cover"
                    />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-fg-subtle">
                      <CalendarSearch className="h-4 w-4" aria-hidden />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-fg">
                      {option.title}
                    </span>
                    <span className="block truncate text-xs text-fg-muted">
                      {option.subtitle}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {showNoResults && (
        <div className="mt-2 space-y-2 rounded-xl border border-border bg-bg-elevated p-4">
          <div className="flex items-start gap-2.5">
            <CalendarSearch
              className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--brand)]"
              aria-hidden
            />
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium text-fg">
                Nenhum evento encontrado para “{trimmedTerm}”
              </p>
              <p className="text-xs leading-relaxed text-fg-muted">
                No Zayora, só é possível anunciar ingressos ou criar alertas para
                eventos oficiais previamente cadastrados pela nossa equipe.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-6 text-xs font-medium">
            <Link
              href="/eventos"
              className="text-[color:var(--brand)] hover:underline"
            >
              Ver eventos disponíveis
            </Link>
            <span className="text-fg-subtle" aria-hidden>
              ·
            </span>
            <Link
              href="/fale-conosco"
              className="text-[color:var(--brand)] hover:underline"
            >
              Sugerir evento à equipe
            </Link>
          </div>
        </div>
      )}

      {!trimmedTerm && (
        <p className="mt-2 text-xs text-fg-muted">
          Disponível apenas para eventos oficiais cadastrados no Zayora.{" "}
          <Link
            href="/eventos"
            className="font-medium text-[color:var(--brand)] hover:underline"
          >
            Explorar catálogo
          </Link>
        </p>
      )}
    </div>
  );
}
