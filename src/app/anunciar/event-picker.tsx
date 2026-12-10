"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Flame, Loader2, Plus, Search, X } from "lucide-react";
import { EVENT_CATEGORIES } from "@/lib/domain";
import { detectBoxOfficeNameFromUrl } from "@/lib/box-offices";
import { BRAZIL_STATES, citiesForState } from "@/lib/brazil-locations";
import { AiBadge, Field, Input, Select } from "@/components/ui/primitives";

export type MarketPriceSample = {
  sector: string | null;
  ticketType: string;
  priceCents: number;
};

export type EventOption = {
  id: string;
  slug: string;
  title: string;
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
  allowCreate = true,
  prefill,
  onEventChange,
}: {
  initial?: EventOption | null;
  allowCreate?: boolean;
  prefill?: { title?: string | null; date?: string | null; city?: string | null };
  onEventChange?: (
    event: EventOption | null,
    creatingNew: boolean,
    newEventDate?: string,
    newEventBoxOffice?: string | null,
  ) => void;
}) {
  const [selected, setSelected] = useState<EventOption | null>(initial ?? null);
  const [term, setTerm] = useState("");
  const [focused, setFocused] = useState(false);
  const [options, setOptions] = useState<EventOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  // Estado do modo "Cadastrar novo evento"
  const [newTitle, setNewTitle] = useState(prefill?.title ?? "");
  const [newDate, setNewDate] = useState(prefill?.date ?? "");
  const [newUf, setNewUf] = useState("SP");
  const [newCity, setNewCity] = useState(prefill?.city ?? "");
  const [customCityMode, setCustomCityMode] = useState(Boolean(prefill?.city));
  const [newOfficialUrl, setNewOfficialUrl] = useState("");
  const [didYouMean, setDidYouMean] = useState<EventOption | null>(null);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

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

  // Busca normal + lista "Em alta" ao focar com termo vazio
  useEffect(() => {
    if (selected || creating) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(
          `/api/eventos/buscar?q=${encodeURIComponent(term)}`,
          { signal: controller.signal },
        );
        if (response.ok) {
          setOptions(await response.json());
        }
      } catch {
        // Ignorado em abort
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [term, selected, creating]);

  // Sugestão inteligente "Você quis dizer?" ao digitar nome de novo evento
  useEffect(() => {
    if (!creating || newTitle.trim().length < 4) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/eventos/buscar?suggest=1&q=${encodeURIComponent(newTitle.trim())}`,
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const matches = (await res.json()) as EventOption[];
        const hit = matches.find((m) => !dismissedIds.includes(m.id)) ?? null;
        setDidYouMean(hit);
      } catch {
        // Silencioso
      }
    }, 400);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [creating, newTitle, dismissedIds]);

  const activeSuggestion =
    creating &&
    newTitle.trim().length >= 4 &&
    didYouMean &&
    !dismissedIds.includes(didYouMean.id)
      ? didYouMean
      : null;

  function chooseExisting(option: EventOption) {
    setSelected(option);
    setCreating(false);
    setFocused(false);
    onEventChange?.(option, false);
  }

  function clearSelection() {
    setSelected(null);
    setCreating(false);
    onEventChange?.(null, false);
  }

  function enterCreateMode() {
    setSelected(null);
    setCreating(true);
    onEventChange?.(
      null,
      true,
      newDate,
      detectBoxOfficeNameFromUrl(newOfficialUrl),
    );
  }

  if (selected) {
    return (
      <div>
        <input type="hidden" name="eventId" value={selected.id} />
        <div className="flex items-start justify-between gap-3 rounded-xl border border-[color-mix(in_srgb,var(--brand)_35%,transparent)] bg-[color-mix(in_srgb,var(--brand)_10%,transparent)] px-4 py-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-medium text-fg">
              <Check className="h-4 w-4 text-[color:var(--brand)]" aria-hidden />
              {selected.title}
            </p>
            <p className="mt-0.5 truncate text-xs text-fg-muted">
              {selected.subtitle}
            </p>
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

  if (creating) {
    const stateCities = citiesForState(newUf);
    const todayIso = new Date().toISOString().slice(0, 10);

    return (
      <div className="space-y-4 rounded-xl border border-border bg-bg p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-fg">Cadastrar novo evento</p>
          <button
            type="button"
            onClick={() => {
              setCreating(false);
              onEventChange?.(null, false);
            }}
            className="text-xs font-medium text-[color:var(--brand)] transition hover:underline"
          >
            ← Voltar à busca
          </button>
        </div>

        <Field label="Nome do evento" required>
          <Input
            name="newEventTitle"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Ex.: Festival de Verão 2027"
          />
        </Field>

        {activeSuggestion && (
          <div className="ring-gradient rounded-xl bg-bg-elevated p-3.5 text-xs space-y-2.5">
            <div className="flex items-center gap-2 font-medium text-fg">
              <AiBadge /> Você quis dizer este evento já cadastrado?
            </div>
            <p className="text-fg-muted">
              <strong className="text-fg">{activeSuggestion.title}</strong> ·{" "}
              {activeSuggestion.subtitle}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => chooseExisting(activeSuggestion)}
                className="rounded-pill gradient-brand px-3 py-1 font-semibold text-white"
              >
                Usar este evento
              </button>
              <button
                type="button"
                onClick={() =>
                  setDismissedIds((prev) => [...prev, activeSuggestion.id])
                }
                className="rounded-pill border border-border px-3 py-1 text-fg-muted hover:text-fg"
              >
                Descartar sugestão
              </button>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Data principal" required>
            <Input
              name="newEventDate"
              type="date"
              min={todayIso}
              required
              value={newDate}
              onChange={(e) => {
                setNewDate(e.target.value);
                onEventChange?.(
                  null,
                  true,
                  e.target.value,
                  detectBoxOfficeNameFromUrl(newOfficialUrl),
                );
              }}
            />
          </Field>
          <Field label="Categoria do evento">
            <Select name="newEventCategory" defaultValue="SHOW">
              {EVENT_CATEGORIES.map((category) => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-[170px_1fr]">
          <Field label="Estado (UF)" required>
            <Select
              name="newEventState"
              value={newUf}
              onChange={(e) => {
                const uf = e.target.value;
                setNewUf(uf);
                const list = citiesForState(uf);
                setNewCity(list[0] ?? "");
                setCustomCityMode(false);
              }}
            >
              {BRAZIL_STATES.map((st) => (
                <option key={st.uf} value={st.uf}>
                  {st.name} ({st.uf})
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Cidade" required>
            {customCityMode ? (
              <div className="flex gap-2">
                <Input
                  name="newEventCity"
                  required
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="Digite o nome da cidade"
                />
                <button
                  type="button"
                  onClick={() => {
                    setCustomCityMode(false);
                    setNewCity(stateCities[0] ?? "");
                  }}
                  className="shrink-0 text-xs text-[color:var(--brand)] hover:underline"
                >
                  Lista
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Select
                  name="newEventCity"
                  required
                  value={newCity || stateCities[0] || ""}
                  onChange={(e) => setNewCity(e.target.value)}
                >
                  {stateCities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
                <button
                  type="button"
                  onClick={() => {
                    setCustomCityMode(true);
                    setNewCity("");
                  }}
                  title="Cadastrar outra cidade"
                  className="inline-flex h-11 shrink-0 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-xs font-medium text-fg hover:border-border-strong"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden /> Outra
                </button>
              </div>
            )}
          </Field>
        </div>

        <Field label="Local / Casa de show (opcional)">
          <Input name="newEventVenue" placeholder="Ex.: Allianz Parque" />
        </Field>

        <Field
          label="Link oficial do evento na bilheteria"
          required
          hint="Cole o link da página oficial na Sympla, Ingresse, Ticketmaster, Shotgun ou Eventim. Nossa equipe valida e aplica a capa oficial."
        >
          <Input
            name="newEventOfficialUrl"
            type="url"
            required
            value={newOfficialUrl}
            onChange={(e) => {
              const val = e.target.value;
              setNewOfficialUrl(val);
              onEventChange?.(
                null,
                true,
                newDate,
                detectBoxOfficeNameFromUrl(val),
              );
            }}
            placeholder="https://www.sympla.com.br/evento/..."
          />
        </Field>
      </div>
    );
  }

  const showDropdown = focused && options.length > 0;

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
        {loading && (
          <Loader2 className="h-4 w-4 animate-spin text-fg-subtle" aria-hidden />
        )}
      </div>

      {showDropdown && (
        <div className="mt-2 overflow-hidden rounded-xl border border-border-strong bg-bg-elevated shadow-soft">
          {!term.trim() && (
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
                  className="w-full px-4 py-2.5 text-left transition hover:bg-surface-hover"
                >
                  <span className="block text-sm font-medium text-fg">
                    {option.title}
                  </span>
                  <span className="block text-xs text-fg-subtle">
                    {option.subtitle}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {allowCreate && (
        <button
          type="button"
          onClick={enterCreateMode}
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[color:var(--brand)] hover:underline"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Não encontrou? Cadastrar novo evento
        </button>
      )}
    </div>
  );
}
