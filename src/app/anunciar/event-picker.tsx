"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Plus, Search, X } from "lucide-react";
import { EVENT_CATEGORIES } from "@/lib/domain";
import { Field, Input, Select } from "@/components/ui/primitives";

export type EventOption = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
};

export function EventPicker({
  initial,
  allowCreate = true,
  prefill,
}: {
  initial?: EventOption | null;
  allowCreate?: boolean;
  /** Sugestões vindas da leitura do print pela IA. */
  prefill?: { title?: string | null; date?: string | null; city?: string | null };
}) {
  const [selected, setSelected] = useState<EventOption | null>(initial ?? null);
  const [term, setTerm] = useState("");
  const [options, setOptions] = useState<EventOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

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
        setOptions(await response.json());
      } catch {
        // Busca cancelada ou offline: mantemos a lista anterior.
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [term, selected, creating]);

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
            onClick={() => setSelected(null)}
            aria-label="Trocar evento"
            className="shrink-0 rounded-full p-1 text-fg-subtle transition hover:bg-surface-hover hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  if (creating) {
    return (
      <div className="space-y-4 rounded-xl border border-border bg-bg p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-fg">Cadastrar novo evento</p>
          <button
            type="button"
            onClick={() => setCreating(false)}
            className="text-xs text-fg-subtle transition hover:text-fg"
          >
            Voltar para a busca
          </button>
        </div>

        <Field label="Nome do evento" required>
          <Input
            name="newEventTitle"
            required
            defaultValue={prefill?.title ?? ""}
            placeholder="Ex.: Festival de Verão 2027"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Data" required>
            <Input
              name="newEventDate"
              type="date"
              required
              defaultValue={prefill?.date ?? ""}
            />
          </Field>
          <Field label="Categoria">
            <Select name="newEventCategory" defaultValue="SHOW">
              {EVENT_CATEGORIES.map((category) => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Local (opcional)">
          <Input name="newEventVenue" placeholder="Ex.: Allianz Parque" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
          <Field label="Cidade" required>
            <Input
              name="newEventCity"
              required
              defaultValue={prefill?.city ?? ""}
              placeholder="Ex.: São Paulo"
            />
          </Field>
          <Field label="UF" required>
            <Input
              name="newEventState"
              required
              maxLength={2}
              placeholder="SP"
              className="uppercase"
            />
          </Field>
        </div>
      </div>
    );
  }

  return (
    <div ref={boxRef}>
      <div className="flex h-11 items-center gap-2 rounded-xl border border-border bg-bg-elevated px-3.5 focus-within:border-[color:var(--brand)]">
        <Search className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden />
        <input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Busque o evento pelo nome..."
          aria-label="Buscar evento"
          className="min-w-0 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle"
        />
        {loading && (
          <Loader2 className="h-4 w-4 animate-spin text-fg-subtle" aria-hidden />
        )}
      </div>

      {options.length > 0 && (
        <ul className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-border bg-bg-elevated">
          {options.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                onClick={() => setSelected(option)}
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
      )}

      {allowCreate && (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[color:var(--brand)] hover:underline"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Não encontrou? Cadastrar novo evento
        </button>
      )}
    </div>
  );
}
