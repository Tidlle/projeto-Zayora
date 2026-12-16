"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useState } from "react";
import {
  Check,
  ChevronDown,
  ExternalLink,
  ImagePlus,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Badge,
  Card,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { FileDropzone } from "@/components/ui/interactive";
import { detectBoxOfficeNameFromUrl } from "@/lib/box-offices";
import {
  DEFAULT_EVENT_SECTORS,
  DEFAULT_TICKET_CATEGORIES,
  EVENT_CATEGORIES,
  formatTicketCategory,
} from "@/lib/domain";
import { BRAZIL_STATES, citiesForState } from "@/lib/brazil-locations";
import {
  approvePendingEventCover,
  createAdminEvent,
  rejectPendingEventCover,
  updateAdminEvent,
  type AdminEventState,
} from "../actions";

export type AdminEventItem = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  dateIso: string;
  dateLabel: string;
  extraDatesText: string;
  sectors: string[];
  ticketCategories: string[];
  category: string;
  imageUrl: string | null;
  pendingImageUrl: string | null;
  officialUrl: string | null;
  boxOffice: string | null;
  city: string;
  state: string;
  venueName: string | null;
  status: string;
  activeListingsCount: number;
};

type ImportApiResult = {
  ok?: boolean;
  error?: string;
  officialUrl?: string;
  boxOffice?: string | null;
  title?: string | null;
  description?: string | null;
  dateIso?: string | null;
  extraDatesIso?: string[];
  category?: string | null;
  venueName?: string | null;
  city?: string | null;
  state?: string | null;
  imageUrl?: string | null;
};

function Feedback({ state }: { state: AdminEventState }) {
  if (!state) return null;
  if (state.error) {
    return (
      <p className="rounded-xl border border-[color-mix(in_srgb,var(--danger)_40%,transparent)] bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] px-3.5 py-2.5 text-xs text-[color:var(--danger)]">
        {state.error}
      </p>
    );
  }
  if (state.success) {
    return (
      <p className="rounded-xl border border-[color-mix(in_srgb,var(--success)_40%,transparent)] bg-[color-mix(in_srgb,var(--success)_10%,transparent)] px-3.5 py-2.5 text-xs text-[color:var(--success)]">
        {state.success}
      </p>
    );
  }
  return null;
}

function TicketOptionsEditor({
  initialSectors,
  initialCategories,
}: {
  initialSectors: string[];
  initialCategories: string[];
}) {
  const [sectors, setSectors] = useState<string[]>(initialSectors);
  const [newSector, setNewSector] = useState("");
  const [categories, setCategories] = useState<string[]>(initialCategories);
  const [newCategory, setNewCategory] = useState("");

  function addItem(
    rawValue: string,
    list: string[],
    setList: (next: string[]) => void,
    clear: () => void,
  ) {
    const clean = rawValue.trim().slice(0, 50);
    if (!clean) return;
    if (!list.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      setList([...list, clean]);
    }
    clear();
  }

  function removeItem(
    target: string,
    list: string[],
    setList: (next: string[]) => void,
  ) {
    if (list.length <= 1) return;
    setList(list.filter((item) => item !== target));
  }

  function togglePreset(
    value: string,
    list: string[],
    setList: (next: string[]) => void,
  ) {
    const exists = list.some(
      (item) => item.toLowerCase() === value.toLowerCase(),
    );
    if (exists) {
      if (list.length <= 1) return;
      setList(
        list.filter((item) => item.toLowerCase() !== value.toLowerCase()),
      );
    } else {
      setList([...list, value]);
    }
  }

  const sectorPresets = [...DEFAULT_EVENT_SECTORS, "Backstage", "Camarote Open Bar"];

  return (
    <div className="space-y-4 rounded-xl border border-border bg-bg-elevated p-4">
      <input type="hidden" name="sectors" value={JSON.stringify(sectors)} />
      <input
        type="hidden"
        name="ticketCategories"
        value={JSON.stringify(categories)}
      />

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">
          Opções liberadas para quem vai vender neste evento
        </p>
      </div>

      {/* Tipos de ingresso / Setores */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-fg">
          Tipos de ingresso / Setores <span className="text-[color:var(--danger)]">*</span>
        </label>
        <div className="flex flex-wrap gap-1.5">
          {sectors.map((sec) => (
            <span
              key={sec}
              className="inline-flex items-center gap-1 rounded-pill border border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] px-3 py-1 text-xs font-medium text-fg"
            >
              {sec}
              {sectors.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeItem(sec, sectors, setSectors)}
                  aria-label={`Remover ${sec}`}
                  className="ml-0.5 rounded-full p-0.5 text-fg-muted hover:bg-surface hover:text-fg"
                >
                  <X className="h-3 w-3" aria-hidden />
                </button>
              )}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {sectorPresets
            .filter(
              (preset) =>
                !sectors.some((s) => s.toLowerCase() === preset.toLowerCase()),
            )
            .map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => togglePreset(preset, sectors, setSectors)}
                className="inline-flex items-center gap-1 rounded-pill border border-dashed border-border-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-fg-muted hover:border-[color:var(--brand)] hover:text-fg"
              >
                <Plus className="h-3 w-3" aria-hidden />
                {preset}
              </button>
            ))}
        </div>
        <div className="flex gap-2">
          <Input
            value={newSector}
            onChange={(e) => setNewSector(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addItem(newSector, sectors, setSectors, () => setNewSector(""));
              }
            }}
            placeholder="Adicionar outro tipo/setor (ex.: Cadeira Inferior, Área VIP)..."
            className="h-9 text-xs"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              addItem(newSector, sectors, setSectors, () => setNewSector(""))
            }
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Adicionar
          </Button>
        </div>
      </div>

      {/* Categorias */}
      <div className="space-y-2 border-t border-border pt-3">
        <label className="block text-sm font-medium text-fg">
          Categorias de ingresso <span className="text-[color:var(--danger)]">*</span>
        </label>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <span
              key={cat}
              className="inline-flex items-center gap-1 rounded-pill border border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] px-3 py-1 text-xs font-medium text-fg"
            >
              {formatTicketCategory(cat)}
              {categories.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeItem(cat, categories, setCategories)}
                  aria-label={`Remover ${formatTicketCategory(cat)}`}
                  className="ml-0.5 rounded-full p-0.5 text-fg-muted hover:bg-surface hover:text-fg"
                >
                  <X className="h-3 w-3" aria-hidden />
                </button>
              )}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {DEFAULT_TICKET_CATEGORIES.filter(
            (preset) =>
              !categories.some(
                (c) => c.toLowerCase() === preset.value.toLowerCase(),
              ),
          ).map((preset) => (
            <button
              key={preset.value}
              type="button"
              onClick={() =>
                togglePreset(preset.value, categories, setCategories)
              }
              className="inline-flex items-center gap-1 rounded-pill border border-dashed border-border-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-fg-muted hover:border-[color:var(--brand)] hover:text-fg"
            >
              <Plus className="h-3 w-3" aria-hidden />
              {preset.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <Input
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addItem(newCategory, categories, setCategories, () =>
                  setNewCategory(""),
                );
              }
            }}
            placeholder="Adicionar outra categoria (ex.: Meia Estudante, Passaporte)..."
            className="h-9 text-xs"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              addItem(newCategory, categories, setCategories, () =>
                setNewCategory(""),
              )
            }
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Adicionar
          </Button>
        </div>
      </div>
    </div>
  );
}

export function CreateEventPanel() {
  const [open, setOpen] = useState(true);
  const [officialUrl, setOfficialUrl] = useState("");
  const [pulledFromUrl, setPulledFromUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState<{
    tone: "ok" | "warn" | "err";
    text: string;
  } | null>(null);

  const [title, setTitle] = useState("");
  const [dateIso, setDateIso] = useState("");
  const [extraDates, setExtraDates] = useState("");
  const [category, setCategory] = useState("");
  const [uf, setUf] = useState("");
  const [city, setCity] = useState("");
  const [customCity, setCustomCity] = useState(false);
  const [venueName, setVenueName] = useState("");
  const [boxOffice, setBoxOffice] = useState("");
  const [description, setDescription] = useState("");
  const [importedImageUrl, setImportedImageUrl] = useState("");

  const [state, action, pending] = useActionState<AdminEventState, FormData>(
    async (prevState, formData) => {
      const result = await createAdminEvent(prevState, formData);
      if (result?.success) {
        setOfficialUrl("");
        setPulledFromUrl("");
        setTitle("");
        setDateIso("");
        setExtraDates("");
        setCategory("");
        setUf("");
        setCity("");
        setCustomCity(false);
        setVenueName("");
        setBoxOffice("");
        setDescription("");
        setImportedImageUrl("");
        setImportMsg(null);
      }
      return result;
    },
    undefined,
  );

  const stateCities = uf ? citiesForState(uf) : [];

  function handleUrlChange(nextUrl: string) {
    setOfficialUrl(nextUrl);
    const detected = detectBoxOfficeNameFromUrl(nextUrl);
    if (detected && !boxOffice) {
      setBoxOffice(detected);
    }
  }

  async function handleImportFromLink() {
    const trimmed = officialUrl.trim();
    if (!trimmed) {
      setImportMsg({
        tone: "err",
        text: "Cole primeiro o link oficial do evento na bilheteria (https://...).",
      });
      return;
    }

    setImporting(true);
    setImportMsg(null);
    try {
      const res = await fetch("/api/eventos/importar-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = (await res.json()) as ImportApiResult;
      if (!res.ok || !data.ok) {
        setImportMsg({
          tone: "err",
          text: data.error ?? "Não foi possível extrair os dados desse link.",
        });
        return;
      }

      const resolvedUrl = data.officialUrl || trimmed;
      setOfficialUrl(resolvedUrl);
      setPulledFromUrl(resolvedUrl);

      if (data.title) setTitle(data.title);
      if (data.description) setDescription(data.description);
      if (data.boxOffice) setBoxOffice(data.boxOffice);
      if (data.dateIso) setDateIso(data.dateIso);
      if (Array.isArray(data.extraDatesIso)) {
        setExtraDates(data.extraDatesIso.join(", "));
      }
      if (
        data.category &&
        EVENT_CATEGORIES.some((cat) => cat.value === data.category)
      ) {
        setCategory(data.category);
      }
      if (data.venueName) setVenueName(data.venueName);

      if (data.state && BRAZIL_STATES.some((s) => s.uf === data.state)) {
        setUf(data.state);
        const presetCities = citiesForState(data.state);
        if (data.city) {
          const matchedPreset = presetCities.find(
            (c) => c.toLowerCase() === data.city!.trim().toLowerCase(),
          );
          if (matchedPreset) {
            setCity(matchedPreset);
            setCustomCity(false);
          } else {
            setCity(data.city);
            setCustomCity(true);
          }
        } else {
          setCity(presetCities[0] ?? "");
          setCustomCity(false);
        }
      } else if (data.city) {
        setCity(data.city);
        setCustomCity(true);
      }

      if (data.imageUrl) {
        setImportedImageUrl(data.imageUrl);
      }

      const missing: string[] = [];
      if (!data.title && !title) missing.push("nome");
      if (!data.dateIso && !dateIso) missing.push("data principal");
      if (!data.state && !uf) missing.push("estado (UF)");
      if (!data.city && !city) missing.push("cidade");

      if (missing.length > 0) {
        setImportMsg({
          tone: "warn",
          text: `Dados parciais extraídos do link. Complete manualmente antes de salvar: ${missing.join(", ")}.`,
        });
      } else if (data.imageUrl) {
        setImportMsg({
          tone: "ok",
          text: "Dados oficiais e capa extraídos do link! Revise os campos abaixo antes de publicar.",
        });
      } else {
        setImportMsg({
          tone: "ok",
          text: "Dados do evento extraídos do link (nenhuma capa og:image pública encontrada — envie uma arte opcionalmente abaixo).",
        });
      }
    } catch {
      setImportMsg({
        tone: "err",
        text: "Falha de rede ao consultar o link oficial da bilheteria.",
      });
    } finally {
      setImporting(false);
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">Exclusivo para administradores</Badge>
            <span className="text-xs text-fg-muted">
              Sympla · Ingresse · Eventim · Ticketmaster · Total Acesso · Shotgun · Blueticket
            </span>
          </div>
          <h2 className="font-display text-lg font-semibold text-fg sm:text-xl">
            Cadastrar evento pelo link da bilheteria oficial
          </h2>
          <p className="max-w-2xl text-xs text-fg-muted">
            Cole o link oficial da bilheteria para puxar automaticamente título,
            datas, local, cidade/UF, categoria e capa oficial. Assim que salvo, o
            evento fica disponível para usuários anunciarem ingressos.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant={open ? "secondary" : "primary"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? (
            <>
              <ChevronDown className="h-4 w-4 rotate-180" aria-hidden />
              Recolher painel
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" aria-hidden />
              Cadastrar pelo link oficial
            </>
          )}
        </Button>
      </div>

      {!open && state?.success && (
        <div className="mt-4">
          <Feedback state={state} />
        </div>
      )}

      {open && (
        <form
          action={action}
          className="mt-5 space-y-5 border-t border-border pt-5"
        >
          <input
            type="hidden"
            name="importedImageUrl"
            value={importedImageUrl}
          />
          <input type="hidden" name="pulledFromUrl" value={pulledFromUrl} />

          {/* Passo 1: Link oficial obrigatório + Puxar dados do link */}
          <div className="space-y-3 rounded-xl border border-border bg-bg-elevated p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="admin-official-url"
                className="flex items-center gap-1.5 text-sm font-semibold text-fg"
              >
                <Sparkles
                  className="h-4 w-4 text-[color:var(--brand)]"
                  aria-hidden
                />
                Link oficial na bilheteria
                <span className="text-[color:var(--danger)]">*</span>
              </label>
              {boxOffice && (
                <Badge tone="info">Bilheteria: {boxOffice}</Badge>
              )}
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Input
                id="admin-official-url"
                name="officialUrl"
                type="url"
                required
                value={officialUrl}
                onChange={(e) => handleUrlChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && officialUrl.trim() && !pulledFromUrl) {
                    e.preventDefault();
                    void handleImportFromLink();
                  }
                }}
                placeholder="https://www.sympla.com.br/evento/... ou https://www.eventim.com.br/..."
                className="flex-1 bg-surface"
              />
              <Button
                type="button"
                variant="primary"
                size="md"
                disabled={importing}
                onClick={handleImportFromLink}
                className="shrink-0"
              >
                {importing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    Puxando dados...
                  </>
                ) : (
                  <>
                    <Link2 className="h-4 w-4" aria-hidden />
                    Puxar dados do link
                  </>
                )}
              </Button>
            </div>

            <p className="text-xs text-fg-muted">
              Clique em <strong>Puxar dados do link</strong> para preencher e
              revisar as informações abaixo, ou publique diretamente pelo link
              oficial.
            </p>

            {importMsg && (
              <p
                className={`rounded-lg border px-3 py-2 text-xs ${
                  importMsg.tone === "ok"
                    ? "border-[color-mix(in_srgb,var(--success)_35%,transparent)] bg-[color-mix(in_srgb,var(--success)_10%,transparent)] text-[color:var(--success)]"
                    : importMsg.tone === "warn"
                      ? "border-[color-mix(in_srgb,var(--warning)_35%,transparent)] bg-[color-mix(in_srgb,var(--warning)_12%,transparent)] text-[color:var(--warning)]"
                      : "border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] text-[color:var(--danger)]"
                }`}
              >
                {importMsg.text}
              </p>
            )}

            {importedImageUrl && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-2.5">
                <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg border border-border bg-bg-elevated">
                  <Image
                    src={importedImageUrl}
                    alt="Prévia da capa oficial importada"
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 text-xs">
                  <p className="font-medium text-fg">
                    Capa oficial importada da bilheteria
                  </p>
                  <p className="text-fg-muted">
                    Armazenada com segurança e pronta para a vitrine do evento.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImportedImageUrl("")}
                  className="rounded-pill border border-border bg-bg-elevated px-2.5 py-1 text-xs text-fg-muted transition hover:text-fg"
                >
                  Remover
                </button>
              </div>
            )}
          </div>

          {/* Passo 2: Revisão / ajuste fino dos campos extraídos */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
                Dados do evento (revise ou ajuste se necessário)
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Nome do evento"
                hint="Extraído automaticamente do link oficial."
              >
                <Input
                  name="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: Lollapalooza Brasil 2027"
                />
              </Field>
              <Field label="Categoria">
                <Select
                  name="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="">Detectar automaticamente pelo link</option>
                  {EVENT_CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Data principal"
                hint="Extraída do link (ou selecione manualmente)."
              >
                <Input
                  name="date"
                  type="date"
                  value={dateIso}
                  onChange={(e) => setDateIso(e.target.value)}
                />
              </Field>
              <Field
                label="Datas adicionais de festival (opcional)"
                hint="Formato AAAA-MM-DD separadas por vírgula."
              >
                <Input
                  name="extraDates"
                  value={extraDates}
                  onChange={(e) => setExtraDates(e.target.value)}
                  placeholder="Ex.: 2027-03-27, 2027-03-28"
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-[210px_1fr]">
              <Field label="Estado (UF)">
                <Select
                  name="state"
                  value={uf}
                  onChange={(e) => {
                    const nextUf = e.target.value;
                    setUf(nextUf);
                    if (!nextUf) {
                      setCity("");
                      setCustomCity(false);
                      return;
                    }
                    const list = citiesForState(nextUf);
                    setCity(list[0] ?? "");
                    setCustomCity(false);
                  }}
                >
                  <option value="">Detectar pelo link...</option>
                  {BRAZIL_STATES.map((st) => (
                    <option key={st.uf} value={st.uf}>
                      {st.name} ({st.uf})
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Cidade">
                {!uf ? (
                  <Input
                    name="city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Preenchida ao puxar dados do link (ou escolha a UF)"
                  />
                ) : customCity ? (
                  <div className="flex gap-2">
                    <Input
                      name="city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Digite o nome da cidade"
                    />
                    {stateCities.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomCity(false);
                          setCity(stateCities[0] ?? "");
                        }}
                        className="inline-flex h-11 shrink-0 items-center rounded-xl border border-border bg-surface px-3 text-xs font-medium text-[color:var(--brand)] hover:border-border-strong"
                      >
                        Usar lista
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Select
                      name="city"
                      value={city || stateCities[0] || ""}
                      onChange={(e) => setCity(e.target.value)}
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
                        setCustomCity(true);
                        setCity("");
                      }}
                      className="inline-flex h-11 shrink-0 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-xs font-medium text-fg hover:border-border-strong"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden /> Outra cidade
                    </button>
                  </div>
                )}
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Local / Arena (opcional)">
                <Input
                  name="venueName"
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                  placeholder="Ex.: Autódromo de Interlagos"
                />
              </Field>
              <Field label="Bilheteria oficial">
                <Input
                  name="boxOffice"
                  value={boxOffice}
                  onChange={(e) => setBoxOffice(e.target.value)}
                  placeholder="Detectada pelo domínio (Sympla, Ingresse, Eventim...)"
                />
              </Field>
            </div>

            <Field label="Descrição do evento (opcional)">
              <Textarea
                name="description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Resumo importado da bilheteria (se ficar em branco, geramos automaticamente)."
              />
            </Field>

            <TicketOptionsEditor
              initialSectors={[...DEFAULT_EVENT_SECTORS]}
              initialCategories={DEFAULT_TICKET_CATEGORIES.map((c) => c.value)}
            />

            <Field
              label="Substituir capa manualmente (opcional)"
              hint="Se você enviar uma imagem aqui, ela terá prioridade sobre a capa extraída do link."
            >
              <FileDropzone
                name="coverFile"
                accept="image/png,image/jpeg,image/webp"
                compact
                label="Arraste uma arte de capa ou clique para escolher"
                hint="PNG, JPG ou WebP até 8 MB"
              />
            </Field>
          </div>

          <Feedback state={state} />

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
            >
              Fechar
            </Button>
            <Button type="submit" size="md" disabled={pending || importing}>
              {pending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Salvando evento...
                </>
              ) : (
                "Publicar evento oficial"
              )}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

export function AdminEventCard({ event }: { event: AdminEventItem }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState<AdminEventState, FormData>(
    updateAdminEvent,
    undefined,
  );

  const [officialUrl, setOfficialUrl] = useState(event.officialUrl ?? "");
  const [boxOffice, setBoxOffice] = useState(event.boxOffice ?? "");
  const [importedImageUrl, setImportedImageUrl] = useState("");
  const [removeCover, setRemoveCover] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState<{
    tone: "ok" | "err";
    text: string;
  } | null>(null);

  async function pullCoverPreview() {
    const trimmed = officialUrl.trim();
    if (!trimmed) {
      setImportMsg({
        tone: "err",
        text: "Informe o link oficial da bilheteria primeiro.",
      });
      return;
    }

    setImporting(true);
    setImportMsg(null);
    try {
      const res = await fetch("/api/eventos/importar-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = (await res.json()) as ImportApiResult;
      if (!res.ok || !data.ok) {
        setImportMsg({
          tone: "err",
          text: data.error ?? "Não foi possível extrair a capa desse link.",
        });
        return;
      }

      if (data.officialUrl) setOfficialUrl(data.officialUrl);
      if (data.boxOffice && !boxOffice) setBoxOffice(data.boxOffice);

      if (data.imageUrl) {
        setImportedImageUrl(data.imageUrl);
        setRemoveCover(false);
        setImportMsg({
          tone: "ok",
          text: "Capa extraída do link! Clique em “Salvar alterações” para aplicar.",
        });
      } else {
        setImportMsg({
          tone: "err",
          text: "O link não possui meta tag og:image pública. Envie o arquivo manualmente abaixo.",
        });
      }
    } catch {
      setImportMsg({
        tone: "err",
        text: "Erro de conexão ao tentar ler o link.",
      });
    } finally {
      setImporting(false);
    }
  }

  const previewCover = removeCover
    ? null
    : importedImageUrl || event.imageUrl;

  return (
    <li>
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-border bg-bg-elevated sm:h-20 sm:w-32">
              {event.imageUrl ? (
                <Image
                  src={event.imageUrl}
                  alt=""
                  fill
                  unoptimized={event.imageUrl.startsWith("/api/")}
                  sizes="128px"
                  className="object-cover"
                />
              ) : (
                <div className="gradient-brand flex h-full w-full items-center justify-center opacity-75">
                  <span className="rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white">
                    Sem foto
                  </span>
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/eventos/${event.slug}`}
                  className="font-medium text-fg hover:underline"
                >
                  {event.title}
                </Link>
                <Badge
                  tone={event.status === "PUBLISHED" ? "success" : "neutral"}
                >
                  {event.status === "PUBLISHED" ? "Publicado" : "Arquivado"}
                </Badge>
                {!event.imageUrl && !event.pendingImageUrl && (
                  <Badge tone="warn">Capa padrão</Badge>
                )}
              </div>

              <p className="mt-1 text-xs text-fg-muted">
                {event.dateLabel} · {event.city}/{event.state}
                {event.venueName ? ` · ${event.venueName}` : ""}
                {event.boxOffice ? ` · ${event.boxOffice}` : ""} ·{" "}
                <strong>{event.activeListingsCount}</strong> anúncio(s) ativo(s)
              </p>

              {event.officialUrl && (
                <a
                  href={event.officialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-xs text-[color:var(--brand)] hover:underline"
                >
                  <ExternalLink className="h-3 w-3" aria-hidden />
                  Link oficial na bilheteria
                </a>
              )}
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setEditing((v) => !v)}
          >
            {editing ? (
              <>
                <X className="h-3.5 w-3.5" aria-hidden /> Fechar
              </>
            ) : (
              <>
                <Pencil className="h-3.5 w-3.5" aria-hidden /> Editar / Capa
              </>
            )}
          </Button>
        </div>

        {/* Fila de aprovação de capa sugerida pendente (legado) */}
        {event.pendingImageUrl && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[color-mix(in_srgb,var(--brand)_40%,transparent)] bg-[color-mix(in_srgb,var(--brand)_10%,transparent)] p-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-border">
                <Image
                  src={event.pendingImageUrl}
                  alt="Capa sugerida"
                  fill
                  unoptimized
                  className="object-cover"
                />
              </div>
              <div className="min-w-0 text-xs">
                <p className="font-semibold text-fg">
                  Capa oficial extraída de link pendente de aprovação
                </p>
                <p className="text-fg-muted">
                  Ainda invisível na vitrine pública até sua aprovação.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <form action={approvePendingEventCover}>
                <input type="hidden" name="eventId" value={event.id} />
                <Button type="submit" size="sm">
                  <Check className="h-3.5 w-3.5" aria-hidden />
                  Aprovar capa
                </Button>
              </form>
              <form action={rejectPendingEventCover}>
                <input type="hidden" name="eventId" value={event.id} />
                <Button type="submit" variant="ghost" size="sm">
                  Descartar
                </Button>
              </form>
            </div>
          </div>
        )}

        {/* Editor completo do evento + capa */}
        {editing && (
          <form
            action={action}
            className="space-y-4 border-t border-border pt-4"
          >
            <input type="hidden" name="eventId" value={event.id} />
            <input
              type="hidden"
              name="importedImageUrl"
              value={importedImageUrl}
            />
            <input
              type="hidden"
              name="removeCover"
              value={removeCover ? "1" : "0"}
            />

            <div className="space-y-3 rounded-xl border border-border bg-bg-elevated p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-fg">
                <ImagePlus
                  className="h-3.5 w-3.5 text-[color:var(--brand)]"
                  aria-hidden
                />
                Link oficial e capa do evento
              </p>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  name="officialUrl"
                  type="url"
                  value={officialUrl}
                  onChange={(e) => setOfficialUrl(e.target.value)}
                  placeholder="Link oficial na bilheteria (https://...)"
                  className="flex-1 bg-surface"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={importing}
                  onClick={pullCoverPreview}
                >
                  {importing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Extraindo...
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      Extrair capa do link
                    </>
                  )}
                </Button>
              </div>

              {importMsg && (
                <p
                  className={`text-xs ${
                    importMsg.tone === "ok"
                      ? "text-[color:var(--success)]"
                      : "text-[color:var(--danger)]"
                  }`}
                >
                  {importMsg.text}
                </p>
              )}

              {previewCover && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-2.5">
                  <div className="flex items-center gap-3">
                    <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-md border border-border">
                      <Image
                        src={previewCover}
                        alt=""
                        fill
                        unoptimized={previewCover.startsWith("/api/")}
                        className="object-cover"
                      />
                    </div>
                    <span className="text-xs text-fg-muted">
                      {importedImageUrl
                        ? "Nova capa extraída do link"
                        : "Capa atual publicada"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setImportedImageUrl("");
                      setRemoveCover(true);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-[color:var(--danger)] hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    Remover capa
                  </button>
                </div>
              )}

              <FileDropzone
                name="coverFile"
                accept="image/png,image/jpeg,image/webp"
                compact
                label="Ou envie uma nova capa oficial do computador"
                hint="PNG, JPG ou WebP até 8 MB"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Título" required>
                <Input name="title" defaultValue={event.title} required />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Categoria">
                  <Select name="category" defaultValue={event.category}>
                    {EVENT_CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Status">
                  <Select name="status" defaultValue={event.status}>
                    <option value="PUBLISHED">Publicado</option>
                    <option value="ARCHIVED">Arquivado</option>
                  </Select>
                </Field>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Data principal" required>
                <Input
                  name="date"
                  type="date"
                  defaultValue={event.dateIso}
                  required
                />
              </Field>
              <Field label="Datas extras (AAAA-MM-DD)">
                <Input
                  name="extraDates"
                  defaultValue={event.extraDatesText}
                  placeholder="2026-12-11, 2026-12-12"
                />
              </Field>
              <Field label="Bilheteria oficial">
                <Input
                  name="boxOffice"
                  value={boxOffice}
                  onChange={(e) => setBoxOffice(e.target.value)}
                  placeholder="Sympla, Ingresse..."
                />
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-[110px_1fr_1fr]">
              <Field label="UF" required>
                <Select name="state" defaultValue={event.state}>
                  {BRAZIL_STATES.map((st) => (
                    <option key={st.uf} value={st.uf}>
                      {st.uf}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Cidade" required>
                <Input name="city" defaultValue={event.city} required />
              </Field>
              <Field label="Local / Arena">
                <Input
                  name="venueName"
                  defaultValue={event.venueName ?? ""}
                  placeholder="Ex.: Allianz Parque"
                />
              </Field>
            </div>

            <Field label="Descrição">
              <Textarea
                name="description"
                rows={2}
                defaultValue={event.description ?? ""}
              />
            </Field>

            <TicketOptionsEditor
              initialSectors={event.sectors}
              initialCategories={event.ticketCategories}
            />

            <Feedback state={state} />

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setEditing(false)}
              >
                Fechar
              </Button>
              <Button type="submit" size="sm" disabled={pending}>
                {pending ? "Salvando..." : "Salvar alterações"}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </li>
  );
}
