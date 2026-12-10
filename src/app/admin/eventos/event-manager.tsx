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
import { EVENT_CATEGORIES } from "@/lib/domain";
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

export function CreateEventPanel() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<AdminEventState, FormData>(
    createAdminEvent,
    undefined,
  );

  const [officialUrl, setOfficialUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState<{
    tone: "ok" | "err";
    text: string;
  } | null>(null);

  const [title, setTitle] = useState("");
  const [dateIso, setDateIso] = useState("");
  const [extraDates, setExtraDates] = useState("");
  const [category, setCategory] = useState("SHOW");
  const [uf, setUf] = useState("SP");
  const [city, setCity] = useState("São Paulo");
  const [customCity, setCustomCity] = useState(false);
  const [venueName, setVenueName] = useState("");
  const [boxOffice, setBoxOffice] = useState("");
  const [description, setDescription] = useState("");
  const [importedImageUrl, setImportedImageUrl] = useState("");

  const stateCities = citiesForState(uf);

  async function handleImportFromLink() {
    const trimmed = officialUrl.trim();
    if (!trimmed) {
      setImportMsg({
        tone: "err",
        text: "Cole primeiro o link oficial do evento (https://...).",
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
          text: data.error ?? "Não foi possível extrair dados desse link.",
        });
        return;
      }

      if (data.officialUrl) setOfficialUrl(data.officialUrl);
      if (data.title) setTitle(data.title);
      if (data.description) setDescription(data.description);
      if (data.boxOffice) setBoxOffice(data.boxOffice);
      if (data.dateIso) setDateIso(data.dateIso);
      if (data.venueName) setVenueName(data.venueName);
      if (data.state && BRAZIL_STATES.some((s) => s.uf === data.state)) {
        setUf(data.state);
        const cities = citiesForState(data.state);
        if (data.city) {
          setCity(data.city);
          setCustomCity(!cities.includes(data.city));
        } else {
          setCity(cities[0] ?? "");
          setCustomCity(false);
        }
      } else if (data.city) {
        setCity(data.city);
        setCustomCity(true);
      }

      if (data.imageUrl) {
        setImportedImageUrl(data.imageUrl);
        setImportMsg({
          tone: "ok",
          text: "Capa oficial e informações importadas do link com sucesso!",
        });
      } else {
        setImportMsg({
          tone: "ok",
          text: "Informações lidas do link (nenhuma capa og:image encontrada — você pode enviar a arte abaixo).",
        });
      }
    } catch {
      setImportMsg({
        tone: "err",
        text: "Falha de rede ao consultar o link oficial.",
      });
    } finally {
      setImporting(false);
    }
  }

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold text-fg">
            Catálogo oficial de eventos
          </h2>
          <p className="text-xs text-fg-muted">
            Cadastre eventos antecipadamente ou puxe a capa oficial direto pelo
            link da bilheteria (Sympla, Ingresse, Ticketmaster, Eventim,
            Shotgun).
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
              Fechar cadastro
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" aria-hidden />
              Novo evento oficial
            </>
          )}
        </Button>
      </div>

      {open && (
        <form action={action} className="mt-5 space-y-5 border-t border-border pt-5">
          <input
            type="hidden"
            name="importedImageUrl"
            value={importedImageUrl}
          />

          {/* Opção 3: Importação automática via link oficial */}
          <div className="rounded-xl border border-border bg-bg p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[color:var(--brand)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              Importar capa e dados automaticamente pelo link oficial
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                name="officialUrl"
                type="url"
                value={officialUrl}
                onChange={(e) => setOfficialUrl(e.target.value)}
                placeholder="https://www.sympla.com.br/evento/... ou https://www.ingresse.com/..."
                className="flex-1"
              />
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={importing}
                onClick={handleImportFromLink}
              >
                {importing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    Importando...
                  </>
                ) : (
                  <>
                    <Link2 className="h-4 w-4" aria-hidden />
                    Puxar pelo link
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

            {importedImageUrl && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-2.5">
                <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-surface-hover">
                  <Image
                    src={importedImageUrl}
                    alt="Capa oficial importada"
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 text-xs">
                  <p className="font-medium text-fg">
                    Capa oficial pronta para publicar
                  </p>
                  <p className="text-fg-subtle">
                    Extraída do link oficial e salva no armazenamento seguro.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImportedImageUrl("")}
                  className="rounded-pill px-2.5 py-1 text-xs text-fg-subtle hover:bg-surface-hover hover:text-fg"
                >
                  Remover
                </button>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome do evento" required>
              <Input
                name="title"
                required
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
                {EVENT_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Data principal" required>
              <Input
                name="date"
                type="date"
                required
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
                placeholder="Ex.: 2027-03-21, 2027-03-22"
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-[170px_1fr]">
            <Field label="Estado (UF)" required>
              <Select
                name="state"
                value={uf}
                onChange={(e) => {
                  const nextUf = e.target.value;
                  setUf(nextUf);
                  const list = citiesForState(nextUf);
                  setCity(list[0] ?? "");
                  setCustomCity(false);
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
              {customCity ? (
                <div className="flex gap-2">
                  <Input
                    name="city"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Nome da cidade"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCustomCity(false);
                      setCity(stateCities[0] ?? "");
                    }}
                    className="shrink-0 text-xs text-[color:var(--brand)] hover:underline"
                  >
                    Lista
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Select
                    name="city"
                    required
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
                    <Plus className="h-3.5 w-3.5" aria-hidden /> Outra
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
            <Field label="Bilheteria oficial (opcional)">
              <Input
                name="boxOffice"
                value={boxOffice}
                onChange={(e) => setBoxOffice(e.target.value)}
                placeholder="Ex.: Ticketmaster, Sympla, Ingresse..."
              />
            </Field>
          </div>

          <Field label="Descrição do evento (opcional)">
            <Textarea
              name="description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Resumo curto do evento (se deixar em branco, geramos automaticamente)."
            />
          </Field>

          <Field
            label="Ou envie uma capa oficial manualmente (opcional)"
            hint="Se você enviar um arquivo aqui, ele terá prioridade sobre a imagem importada do link."
          >
            <FileDropzone
              name="coverFile"
              accept="image/png,image/jpeg,image/webp"
              compact
              label="Arraste a arte oficial do evento ou clique para escolher"
              hint="PNG, JPG ou WebP até 8 MB (exclusivo para administradores)"
            />
          </Field>

          <Feedback state={state} />

          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={pending}>
              {pending ? "Salvando evento..." : "Publicar evento oficial"}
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
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-border bg-surface-hover sm:h-20 sm:w-32">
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

        {/* Fila de aprovação de capa sugerida via link oficial de vendedor */}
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
                  Capa oficial extraída de link sugerido por vendedor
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

            <div className="rounded-xl border border-border bg-bg p-3.5 space-y-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-fg">
                <ImagePlus
                  className="h-3.5 w-3.5 text-[color:var(--brand)]"
                  aria-hidden
                />
                Capa oficial do evento
              </p>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  name="officialUrl"
                  type="url"
                  value={officialUrl}
                  onChange={(e) => setOfficialUrl(e.target.value)}
                  placeholder="Link oficial na bilheteria (https://...)"
                  className="flex-1"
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
                    <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-md">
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

            <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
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
            </div>

            <Field label="Descrição">
              <Textarea
                name="description"
                rows={2}
                defaultValue={event.description ?? ""}
              />
            </Field>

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
