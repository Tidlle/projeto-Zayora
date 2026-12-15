"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  ChevronDown,
  Flame,
  Info,
  Loader2,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AiBadge,
  Badge,
  Card,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import {
  ConfirmModal,
  FileDropzone,
  useToast,
} from "@/components/ui/interactive";
import {
  calcOrderAmounts,
  calcPaymentFeeCents,
  DEFAULT_TICKET_CATEGORIES,
  DELIVERY_METHODS,
  formatTicketCategory,
  PLATFORM_FEE_RATE,
} from "@/lib/domain";
import { formatBRL, parseBRLToCents } from "@/lib/format";
import { getVaultPolicyForEvent } from "@/lib/box-offices";
import { formatCPF, formatPhone } from "@/lib/validation";
import { cn } from "@/lib/utils";
import { EventPicker, type EventOption } from "./event-picker";
import { completeSellerKyc, type AccountState } from "@/app/conta/actions";
import {
  createListing,
  createWantedAlert,
  type ListingState,
} from "./actions";

type Extraction = {
  eventTitle: string | null;
  eventDate: string | null;
  city: string | null;
  ticketType: string | null;
  sector: string | null;
  quantity: number | null;
  priceCents: number | null;
  confidence: number;
  matchedEventId: string | null;
  matchedEventTitle: string | null;
  matchedEventBoxOffice?: string | null;
};

function formatIsoDayLabel(iso: string): string {
  const d = new Date(`${iso}T12:00:00-03:00`);
  if (Number.isNaN(d.getTime())) return iso;
  const dayMonth = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
  }).format(d);
  const weekday = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
  })
    .format(d)
    .replace(".", "");
  return `${dayMonth} · ${weekday}`;
}

function medianCents(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function Feedback({ state }: { state: ListingState }) {
  if (!state?.error) return null;
  return (
    <p className="rounded-xl border border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] px-3 py-2.5 text-sm text-[color:var(--danger)]">
      {state.error}
    </p>
  );
}

function ScreenshotReader({
  onResult,
}: {
  onResult: (result: Extraction) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  async function upload(file: File) {
    setLoading(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("image", file);
      const response = await fetch("/api/ia/extrair-ingresso", {
        method: "POST",
        body,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Falha ao ler a imagem.");
      onResult(data as Extraction);
      toast({
        title: "Print analisado!",
        description: "Confira os campos preenchidos antes de publicar.",
        tone: "success",
      });
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="ring-gradient space-y-3 rounded-xl bg-bg p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-fg">
            <AiBadge /> Preencher a partir de um print
          </p>
          <p className="mt-1 text-xs text-fg-muted">
            Arraste ou envie o print do ingresso e completamos os campos para
            você conferir.
          </p>
        </div>
        {loading && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[color:var(--brand)]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Lendo...
          </span>
        )}
      </div>

      <FileDropzone
        accept="image/png,image/jpeg,image/webp"
        compact
        disabled={loading}
        label="Arraste o print do ingresso aqui ou clique para enviar"
        hint="PNG, JPG ou WebP até 8 MB"
        onFileSelect={(file) => upload(file)}
      />

      {error && <p className="text-xs text-[color:var(--danger)]">{error}</p>}
    </div>
  );
}

function SellerKycCard({
  defaultDocument,
  defaultPhone,
}: {
  defaultDocument: string | null;
  defaultPhone: string | null;
}) {
  const [state, action, pending] = useActionState<AccountState, FormData>(
    completeSellerKyc,
    undefined,
  );

  return (
    <Card className="ring-gradient space-y-5 p-6">
      <div>
        <p className="flex items-center gap-2 font-medium text-fg">
          <ShieldCheck
            className="h-5 w-5 text-[color:var(--success)]"
            aria-hidden
          />
          Confirme sua identidade para anunciar
        </p>
        <p className="mt-1 text-sm text-fg-muted">
          Para evitar contas falsas, exigimos CPF único e WhatsApp válido. Assim
          que preencher abaixo, o formulário de anúncio abre imediatamente.
        </p>
      </div>

      <form action={action} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="CPF" required>
            <Input
              name="document"
              inputMode="numeric"
              required
              readOnly={Boolean(defaultDocument)}
              defaultValue={defaultDocument ? formatCPF(defaultDocument) : ""}
              placeholder="000.000.000-00"
            />
          </Field>

          <Field label="WhatsApp com DDD" required>
            <Input
              name="phone"
              inputMode="tel"
              required
              defaultValue={defaultPhone ? formatPhone(defaultPhone) : ""}
              placeholder="(11) 90000-0000"
            />
          </Field>
        </div>

        {state?.error && (
          <p className="text-sm text-[color:var(--danger)]">{state.error}</p>
        )}
        {state?.success && (
          <p className="text-sm text-[color:var(--success)]">{state.success}</p>
        )}

        <Button type="submit" disabled={pending}>
          {pending ? "Verificando..." : "Verificar e liberar anúncio"}
        </Button>

        <p className="text-[11px] leading-relaxed text-fg-subtle">
          Protegido pela LGPD: seu CPF e WhatsApp são usados exclusivamente para
          unicidade cadastral, prevenção a fraudes, repasses via Pix e avisos do
          pedido — nunca aparecem publicamente.
        </p>
      </form>
    </Card>
  );
}

/* ---------------------------------------------------------------------------
 * Termômetro de Preço ao Vivo (Passo 2)
 * ------------------------------------------------------------------------- */

function PriceThermometer({
  askingCents,
  samplesCents,
  onApplyPrice,
}: {
  askingCents: number;
  samplesCents: number[];
  onApplyPrice: (cents: number) => void;
}) {
  const [infoOpen, setInfoOpen] = useState(false);

  const avg = useMemo(() => medianCents(samplesCents), [samplesCents]);
  if (!avg || askingCents <= 0) return null;

  const fastCents = Math.max(500, Math.round(avg * 0.9));
  const highCents = Math.round(avg * 1.08);
  const sliderMin = Math.max(500, Math.round(avg * 0.6));
  const sliderMax = Math.max(highCents + 1000, Math.round(avg * 1.45));

  const zone =
    askingCents <= fastCents
      ? "rapido"
      : askingCents <= highCents
        ? "justo"
        : "alto";

  const badgeProps =
    zone === "rapido"
      ? { tone: "success" as const, label: "Alta chance de venda" }
      : zone === "justo"
        ? { tone: "info" as const, label: "Chance média de venda" }
        : { tone: "warn" as const, label: "Baixa chance de venda" };

  const extremeLowPct =
    askingCents < avg * 0.45 ? Math.round((1 - askingCents / avg) * 100) : 0;

  return (
    <div className="rounded-xl border border-border bg-bg p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AiBadge label="Termômetro de preço" />
          <button
            type="button"
            onClick={() => setInfoOpen(true)}
            aria-label="Como funciona o termômetro de preço"
            className="rounded-full p-1 text-fg-subtle transition hover:bg-surface-hover hover:text-fg"
          >
            <Info className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
        <Badge tone={badgeProps.tone}>{badgeProps.label}</Badge>
      </div>

      {extremeLowPct > 0 && (
        <p className="flex items-start gap-2 rounded-lg border border-[color-mix(in_srgb,var(--warning)_40%,transparent)] bg-[color-mix(in_srgb,var(--warning)_12%,transparent)] px-3 py-2 text-xs text-[color:var(--warning)]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          Esse preço está {extremeLowPct}% abaixo da média deste evento. Confira
          se digitou o valor certo.
        </p>
      )}

      <div>
        <div className="mb-1.5 flex justify-between text-[11px] font-medium text-fg-subtle">
          <span className={cn(zone === "rapido" && "text-[color:var(--success)]")}>
            Rápido
          </span>
          <span className={cn(zone === "justo" && "text-[color:var(--info)]")}>
            Justo
          </span>
          <span className={cn(zone === "alto" && "text-[color:var(--warning)]")}>
            Alto
          </span>
        </div>

        <input
          type="range"
          min={sliderMin}
          max={sliderMax}
          step={100}
          value={Math.min(sliderMax, Math.max(sliderMin, askingCents))}
          onChange={(e) => onApplyPrice(Number(e.target.value))}
          aria-label="Ajustar seu preço no termômetro"
          className="h-2 w-full cursor-pointer accent-[color:var(--brand)]"
        />

        <div className="mt-1 flex justify-between text-[11px] text-fg-subtle">
          <span>{formatBRL(fastCents)}</span>
          <span>Média {formatBRL(avg)}</span>
          <span>{formatBRL(highCents)}</span>
        </div>
      </div>

      {askingCents > fastCents && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs">
          <span className="flex items-center gap-1.5 text-fg-muted">
            <Flame className="h-3.5 w-3.5 text-[color:var(--brand)]" aria-hidden />
            <strong className="uppercase tracking-wide text-fg">
              Vender mais rápido:
            </strong>{" "}
            {formatBRL(fastCents)}
          </span>
          <button
            type="button"
            onClick={() => onApplyPrice(fastCents)}
            className="rounded-pill gradient-brand px-3 py-1 font-semibold text-white transition hover:brightness-110"
          >
            Usar {formatBRL(fastCents)}
          </button>
        </div>
      )}

      <ConfirmModal
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        title="Termômetro de preço do Zayora"
        description="O termômetro analisa os valores praticados nos ingressos similares deste evento (disponíveis e já vendidos) para indicar sua velocidade estimada de venda. Arraste a barra ou toque na sugestão para ajustar seu valor."
      >
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="w-full"
          onClick={() => setInfoOpen(false)}
        >
          Entendi
        </Button>
      </ConfirmModal>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Formulário Completo em 3 Etapas (Vender)
 * ------------------------------------------------------------------------- */

function SellForm({ initialEvent }: { initialEvent: EventOption | null }) {
  const [state, action, pending] = useActionState<ListingState, FormData>(
    createListing,
    undefined,
  );
  const [extraction, setExtraction] = useState<Extraction | null>(null);
  const [pickerKey, setPickerKey] = useState(0);
  const [prefillQuery, setPrefillQuery] = useState("");
  const [aiMatchNotice, setAiMatchNotice] = useState<{
    tone: "info" | "warn";
    text: string;
  } | null>(null);

  // Passo 1 — Evento oficial cadastrado, Datas do evento, Setor/Tipo e Categoria
  const [activeEvent, setActiveEvent] = useState<EventOption | null>(
    initialEvent,
  );

  const initialDates = initialEvent?.dates?.length ? initialEvent.dates : [];
  const [selectedDates, setSelectedDates] = useState<string[]>(
    initialDates.length ? [initialDates[0]] : [],
  );

  const [sector, setSector] = useState<string>(
    initialEvent?.sectors?.[0] ?? "Pista",
  );
  const [customSectorMode, setCustomSectorMode] = useState(false);

  const [category, setCategory] = useState<string>("INTEIRA");
  const [customCategoryMode, setCustomCategoryMode] = useState(false);

  // Passo 2 — Preço, Quantidade, Lote e Entrega / Cofre Automático
  const [rawPrice, setRawPrice] = useState("");
  const [quantity, setQuantity] = useState<number>(1);
  const [sellTogether, setSellTogether] = useState(false);
  const [bundleModalOpen, setBundleModalOpen] = useState(false);
  const [selectedDeliveryMethod, setSelectedDeliveryMethod] =
    useState<string>("TRANSFERENCIA");
  const [vaultEnabled, setVaultEnabled] = useState(false);
  const [vaultLinks, setVaultLinks] = useState<string[]>([""]);

  // Passo 3 — Opções de Venda (Negociação, Concorrência, Taxas, Referência)
  const [optionsExpanded, setOptionsExpanded] = useState(false);
  const [acceptsOffers, setAcceptsOffers] = useState(false);
  const [autoAcceptMin, setAutoAcceptMin] = useState("");

  const [reactCompetitor, setReactCompetitor] = useState(false);
  const [competitorWhen, setCompetitorWhen] = useState<"PUBLISH" | "SALE">(
    "PUBLISH",
  );
  const [competitorAction, setCompetitorAction] = useState<
    "NOTIFY" | "UNDERCUT"
  >("NOTIFY");
  const [minPrice, setMinPrice] = useState("");

  const [absorbsBuyerFee, setAbsorbsBuyerFee] = useState(false);
  const [originalPrice, setOriginalPrice] = useState("");

  const priceCents = parseBRLToCents(rawPrice) ?? 0;
  const hasEventReady = Boolean(activeEvent);

  const currentStep = !hasEventReady
    ? 1
    : priceCents < 500
      ? 2
      : 3;

  const availableDates = useMemo(() => {
    return [...(activeEvent?.dates ?? [])].sort();
  }, [activeEvent]);

  const sectorChoices = useMemo(() => {
    return activeEvent?.sectors?.length
      ? activeEvent.sectors
      : ["Pista", "Pista Premium", "VIP", "Camarote"];
  }, [activeEvent]);

  const categoryChoices = useMemo(() => {
    const codes = activeEvent?.categories?.length
      ? activeEvent.categories
      : DEFAULT_TICKET_CATEGORIES.map((c) => c.value);
    return Array.from(new Set(codes));
  }, [activeEvent]);

  const thermometerSamples = useMemo(() => {
    if (!activeEvent?.marketPrices?.length) return [];
    const bySector = activeEvent.marketPrices.filter(
      (m) =>
        m.sector &&
        sector &&
        m.sector.toLowerCase() === sector.trim().toLowerCase(),
    );
    const source = bySector.length ? bySector : activeEvent.marketPrices;
    return source.map((m) => m.priceCents);
  }, [activeEvent, sector]);

  const computedCompetitorRule = !reactCompetitor
    ? "OFF"
    : `${competitorAction}_ON_${competitorWhen}`;

  const optionsSummary = useMemo(() => {
    const parts: string[] = [];
    if (!sellTogether && acceptsOffers) {
      parts.push(
        autoAcceptMin.trim() ? "Propostas automáticas" : "Propostas ligadas",
      );
    }
    if (reactCompetitor) {
      parts.push(
        competitorAction === "UNDERCUT"
          ? "Sempre o mais barato"
          : "Aviso de ingresso mais barato",
      );
    }
    if (absorbsBuyerFee) {
      parts.push("Sem taxa para o comprador");
    }
    return parts.length ? parts.join(" · ") : "Propostas e automações desligadas";
  }, [
    sellTogether,
    acceptsOffers,
    autoAcceptMin,
    reactCompetitor,
    competitorAction,
    absorbsBuyerFee,
  ]);

  const netPreview = useMemo(() => {
    if (priceCents < 500) return null;
    const pixFee = calcPaymentFeeCents(priceCents * quantity, "PIX");
    return calcOrderAmounts(priceCents, quantity, pixFee, absorbsBuyerFee);
  }, [priceCents, quantity, absorbsBuyerFee]);

  const currentBoxOffice = activeEvent?.boxOffice ?? null;

  const vaultPolicy = useMemo(
    () => getVaultPolicyForEvent(currentBoxOffice, selectedDeliveryMethod),
    [currentBoxOffice, selectedDeliveryMethod],
  );
  const effectiveVaultEnabled = vaultPolicy.supported && vaultEnabled;

  function syncVaultLinkSlots(targetQty: number, together: boolean) {
    setVaultLinks((prev) => {
      if (!together) {
        if (prev.length === targetQty) return prev;
        if (prev.length > targetQty) return prev.slice(0, targetQty);
        return [
          ...prev,
          ...Array.from({ length: targetQty - prev.length }, () => ""),
        ];
      }
      const clamped = Math.min(targetQty, Math.max(1, prev.length));
      return prev.slice(0, clamped);
    });
  }

  function handleEventChange(ev: EventOption | null) {
    setActiveEvent(ev);
    setAiMatchNotice(null);
    if (ev) {
      setPrefillQuery("");
      const evDates = ev.dates ?? [];
      setSelectedDates(evDates.length ? [evDates[0]] : []);
      const firstSec = ev.sectors?.[0] ?? "Pista";
      setSector(firstSec);
      setCustomSectorMode(false);
    } else {
      setSelectedDates([]);
    }
  }

  function toggleDate(iso: string) {
    setSelectedDates((prev) => {
      if (prev.includes(iso)) {
        return prev.length > 1 ? prev.filter((d) => d !== iso) : prev;
      }
      return [...prev, iso].sort();
    });
  }

  async function handleExtractionResult(result: Extraction) {
    setExtraction(result);
    if (result.quantity && result.quantity > 0) {
      const nextQty = Math.min(20, result.quantity);
      setQuantity(nextQty);
      syncVaultLinkSlots(nextQty, sellTogether);
    }
    if (result.priceCents && result.priceCents > 0) {
      setRawPrice((result.priceCents / 100).toFixed(2).replace(".", ","));
    }
    if (result.sector) {
      setSector(result.sector);
      setCustomSectorMode(true);
    }
    if (result.ticketType) {
      setCategory(result.ticketType);
    }

    let matchedOption: EventOption | null = null;
    let candidateOptions: EventOption[] = [];

    if (result.matchedEventId) {
      try {
        const res = await fetch(
          `/api/eventos/buscar?id=${encodeURIComponent(result.matchedEventId)}`,
        );
        if (res.ok) {
          const items = (await res.json()) as EventOption[];
          matchedOption = items[0] ?? null;
        }
      } catch {
        // Ignora erro de rede ao hidratar evento
      }
    }

    const extractedTitle = result.eventTitle?.trim() ?? "";
    if (!matchedOption && extractedTitle) {
      try {
        const directRes = await fetch(
          `/api/eventos/buscar?q=${encodeURIComponent(extractedTitle)}`,
        );
        if (directRes.ok) {
          candidateOptions = (await directRes.json()) as EventOption[];
        }
        if (candidateOptions.length === 0 && extractedTitle.length >= 3) {
          const suggestRes = await fetch(
            `/api/eventos/buscar?suggest=1&q=${encodeURIComponent(extractedTitle)}`,
          );
          if (suggestRes.ok) {
            candidateOptions = (await suggestRes.json()) as EventOption[];
          }
        }
      } catch {
        // Ignora erro de rede ao buscar sugestões
      }

      const normExtracted = extractedTitle.toLowerCase();
      matchedOption =
        candidateOptions.find(
          (item) => item.title.trim().toLowerCase() === normExtracted,
        ) ??
        (candidateOptions.length === 1 &&
        (candidateOptions[0].title.toLowerCase().includes(normExtracted) ||
          normExtracted.includes(candidateOptions[0].title.toLowerCase()))
          ? candidateOptions[0]
          : null);
    }

    if (matchedOption) {
      setActiveEvent(matchedOption);
      setPrefillQuery("");
      setAiMatchNotice(null);
      const evDates = matchedOption.dates ?? [];
      if (result.eventDate && evDates.includes(result.eventDate)) {
        setSelectedDates([result.eventDate]);
      } else {
        setSelectedDates(evDates.length ? [evDates[0]] : []);
      }
      if (!result.sector) {
        setSector(matchedOption.sectors?.[0] ?? "Pista");
        setCustomSectorMode(false);
      }
    } else if (extractedTitle) {
      setActiveEvent(null);
      setSelectedDates([]);
      setPrefillQuery(extractedTitle);
      if (candidateOptions.length > 0) {
        setAiMatchNotice({
          tone: "info",
          text: `Identificamos “${extractedTitle}” no ingresso. Selecione abaixo o evento oficial correspondente.`,
        });
      } else {
        setAiMatchNotice({
          tone: "warn",
          text: `O evento “${extractedTitle}” identificado no seu ingresso ainda não está disponível na plataforma. Só é possível anunciar ingressos de eventos oficiais cadastrados pela equipe Zayora.`,
        });
      }
    } else if (!activeEvent) {
      setAiMatchNotice({
        tone: "info",
        text: "Não conseguimos identificar o nome do evento na imagem. Busque e selecione um evento oficial disponível abaixo.",
      });
    }

    setPickerKey((key) => key + 1);
  }

  return (
    <form action={action} className="space-y-8">
      {/* Hidden state sync fields */}
      <input
        type="hidden"
        name="selectedDates"
        value={JSON.stringify(selectedDates)}
      />
      <input type="hidden" name="sector" value={sector} />
      <input type="hidden" name="ticketType" value={category} />
      <input type="hidden" name="quantity" value={quantity} />
      {sellTogether && quantity > 1 && (
        <input type="hidden" name="sellTogether" value="on" />
      )}
      {!sellTogether && acceptsOffers && (
        <input type="hidden" name="acceptsOffers" value="on" />
      )}
      <input
        type="hidden"
        name="competitorRule"
        value={computedCompetitorRule}
      />
      {absorbsBuyerFee && (
        <input type="hidden" name="absorbsBuyerFee" value="on" />
      )}

      {/* Barra de Progresso 1 a 3 */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-[color:var(--brand)]">
            Passo {currentStep} de 3
          </span>
          <span className="text-fg-subtle">
            {currentStep === 1
              ? "Escolha o evento e o ingresso"
              : currentStep === 2
                ? "Defina o preço e a quantidade"
                : "Pronto para publicar ou ajustar opções"}
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={3}
          aria-valuenow={currentStep}
          className="grid grid-cols-3 gap-1.5"
        >
          {[1, 2, 3].map((step) => (
            <div
              key={step}
              className={cn(
                "h-1.5 rounded-full transition-colors duration-300",
                step <= currentStep ? "gradient-brand" : "bg-border",
              )}
            />
          ))}
        </div>
      </div>

      {/* Leitor de Print IA */}
      <ScreenshotReader
        onResult={(result) => {
          void handleExtractionResult(result);
        }}
      />

      {extraction && extraction.confidence < 0.4 && (
        <p className="text-xs text-fg-subtle">
          A leitura ficou com baixa confiança — confira os campos antes de
          publicar.
        </p>
      )}

      {/* =====================================================================
          SEÇÃO 1: O QUE VOCÊ VENDE
         ===================================================================== */}
      <Card className="space-y-5 p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <span className="gradient-brand flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white">
            1
          </span>
          <h2 className="font-display text-lg font-semibold text-fg">
            O que você vende
          </h2>
        </div>

        {aiMatchNotice && (
          <div
            className={cn(
              "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs",
              aiMatchNotice.tone === "warn"
                ? "border-[color-mix(in_srgb,var(--warning)_40%,transparent)] bg-[color-mix(in_srgb,var(--warning)_12%,transparent)] text-fg"
                : "border-border bg-bg-elevated text-fg-muted",
            )}
          >
            {aiMatchNotice.tone === "warn" ? (
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--warning)]"
                aria-hidden
              />
            ) : (
              <AiBadge className="mt-0.5" />
            )}
            <div className="min-w-0 space-y-1">
              <p className="leading-relaxed">{aiMatchNotice.text}</p>
              {aiMatchNotice.tone === "warn" && (
                <p className="text-fg-muted">
                  <Link
                    href="/fale-conosco"
                    className="font-medium text-[color:var(--brand)] hover:underline"
                  >
                    Fale conosco
                  </Link>{" "}
                  para sugerir o cadastro oficial deste evento.
                </p>
              )}
            </div>
          </div>
        )}

        <Field label="Evento" required>
          <EventPicker
            key={pickerKey}
            initial={activeEvent}
            initialQuery={prefillQuery}
            onEventChange={handleEventChange}
          />
        </Field>

        {hasEventReady && (
          <>
            {/* Datas e Passaporte (somente datas registradas pelo admin no evento) */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label className="text-sm font-medium text-fg">
                  Data do evento
                  <span className="ml-0.5 text-[color:var(--danger)]">*</span>
                </label>
                {availableDates.length > 1 && (
                  <span className="text-xs text-fg-muted">
                    Selecione 1 ou mais datas do festival
                  </span>
                )}
              </div>

              {availableDates.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {availableDates.map((iso) => {
                    const checked = selectedDates.includes(iso);
                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => toggleDate(iso)}
                        aria-pressed={checked}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-pill border px-3.5 py-1.5 text-xs font-medium transition",
                          checked
                            ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-fg"
                            : "border-border bg-bg text-fg-muted hover:border-border-strong hover:text-fg",
                        )}
                      >
                        {formatIsoDayLabel(iso)}
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedDates.length >= 2 && (
                <p className="mt-2.5 rounded-xl border border-[color-mix(in_srgb,var(--brand)_35%,transparent)] bg-[color-mix(in_srgb,var(--brand)_10%,transparent)] px-3 py-2 text-xs text-fg">
                  <Sparkles
                    className="mr-1.5 inline h-3.5 w-3.5 text-[color:var(--brand)]"
                    aria-hidden
                  />
                  <strong>Passaporte · {selectedDates.length} dias</strong> — o
                  comprador leva acesso para todas as datas marcadas.
                </p>
              )}
            </div>

            {/* Tipo / Setor */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="text-sm font-medium text-fg">
                  Tipo de ingresso / Setor
                  <span className="ml-0.5 text-[color:var(--danger)]">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (customSectorMode) {
                      setCustomSectorMode(false);
                      setSector(sectorChoices[0] ?? "Pista");
                    } else {
                      setCustomSectorMode(true);
                      setSector("");
                    }
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[color:var(--brand)] hover:underline"
                >
                  {customSectorMode ? (
                    "Voltar às opções"
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" aria-hidden /> Cadastrar
                      novo tipo
                    </>
                  )}
                </button>
              </div>

              {customSectorMode ? (
                <Input
                  value={sector}
                  maxLength={50}
                  required
                  onChange={(e) => setSector(e.target.value)}
                  placeholder="Ex.: Pista Premium, Backstage, Cadeira Inferior..."
                />
              ) : (
                <div role="radiogroup" className="flex flex-wrap gap-2">
                  {sectorChoices.map((sec) => {
                    const active = sector === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setSector(sec)}
                        className={cn(
                          "rounded-pill border px-3.5 py-1.5 text-xs font-medium transition",
                          active
                            ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-fg"
                            : "border-border bg-bg text-fg-muted hover:border-border-strong hover:text-fg",
                        )}
                      >
                        {sec}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Categoria (Inteira, Meia, Social ou Custom) */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="text-sm font-medium text-fg">
                  Categoria
                  <span className="ml-0.5 text-[color:var(--danger)]">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (customCategoryMode) {
                      setCustomCategoryMode(false);
                      setCategory("INTEIRA");
                    } else {
                      setCustomCategoryMode(true);
                      setCategory("");
                    }
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[color:var(--brand)] hover:underline"
                >
                  {customCategoryMode ? (
                    "Voltar às opções"
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" aria-hidden /> Cadastrar
                      nova categoria
                    </>
                  )}
                </button>
              </div>

              {customCategoryMode ? (
                <Input
                  value={category}
                  maxLength={50}
                  required
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Ex.: Meia Estudante, Ingresso Social, Passaporte..."
                />
              ) : (
                <div role="radiogroup" className="flex flex-wrap gap-2">
                  {categoryChoices.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setCategory(cat)}
                        className={cn(
                          "rounded-pill border px-3.5 py-1.5 text-xs font-medium transition",
                          active
                            ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-fg"
                            : "border-border bg-bg text-fg-muted hover:border-border-strong hover:text-fg",
                        )}
                      >
                        {formatTicketCategory(cat)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </Card>

      {/* =====================================================================
          SEÇÃO 2: DEFINA O PREÇO E A ENTREGA
         ===================================================================== */}
      {hasEventReady && (
        <Card className="space-y-5 p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="gradient-brand flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white">
              2
            </span>
            <h2 className="font-display text-lg font-semibold text-fg">
              Defina o preço
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
            <Field label="Preço por ingresso (R$)" required hint="Ex.: 250,00">
              <Input
                name="price"
                inputMode="decimal"
                required
                value={rawPrice}
                onChange={(e) => setRawPrice(e.target.value)}
                placeholder="R$ 0,00"
              />
            </Field>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-fg">
                Quantidade<span className="ml-0.5 text-[color:var(--danger)]">*</span>
              </label>
              <div className="flex h-11 items-center justify-between rounded-xl border border-border bg-bg-elevated px-2">
                <button
                  type="button"
                  disabled={quantity <= 1}
                  onClick={() => {
                    const next = Math.max(1, quantity - 1);
                    const nextTogether = next === 1 ? false : sellTogether;
                    setQuantity(next);
                    if (next === 1) setSellTogether(false);
                    syncVaultLinkSlots(next, nextTogether);
                  }}
                  aria-label="Diminuir quantidade"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted transition hover:bg-surface-hover hover:text-fg disabled:opacity-35"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="font-display text-base font-semibold text-fg">
                  {quantity}
                </span>
                <button
                  type="button"
                  disabled={quantity >= 20}
                  onClick={() => {
                    const next = Math.min(20, quantity + 1);
                    setQuantity(next);
                    syncVaultLinkSlots(next, sellTogether);
                  }}
                  aria-label="Aumentar quantidade"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted transition hover:bg-surface-hover hover:text-fg disabled:opacity-35"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Cálculo ao vivo (Quantidade >= 2 ou líquido estimado) */}
          {priceCents >= 500 && (
            <div
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-bg px-3.5 py-2.5 text-xs text-fg-muted"
            >
              <span>
                {quantity >= 2
                  ? sellTogether
                    ? `${quantity} ingressos de ${formatBRL(priceCents)} = ${formatBRL(priceCents * quantity)} no pacote fechado`
                    : `${quantity} ingressos disponíveis por ${formatBRL(priceCents)} cada`
                  : `Preço unitário anunciado: ${formatBRL(priceCents)}`}
              </span>
              {netPreview && (
                <span className="font-medium text-[color:var(--success)]">
                  Você recebe líquido:{" "}
                  <strong>{formatBRL(netPreview.sellerPayoutCents)}</strong>
                </span>
              )}
            </div>
          )}

          {/* Termômetro de Preço ao Vivo */}
          {thermometerSamples.length > 0 && priceCents >= 500 && (
            <PriceThermometer
              askingCents={priceCents}
              samplesCents={thermometerSamples}
              onApplyPrice={(cents) =>
                setRawPrice((cents / 100).toFixed(2).replace(".", ","))
              }
            />
          )}

          {/* Switch "Somente vender todos juntos" */}
          {quantity >= 2 && (
            <div className="rounded-xl border border-border bg-bg p-4">
              <label className="flex cursor-pointer items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-fg">
                    Somente vender todos juntos
                  </p>
                  <p className="mt-0.5 text-xs text-fg-muted">
                    {sellTogether
                      ? `Ligado: os ${quantity} ingressos saem num pacote único. Não dá para comprar avulso.`
                      : `Desligado: compradores podem levar 1 ou mais dos seus ${quantity} ingressos.`}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={sellTogether}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setBundleModalOpen(true);
                    } else {
                      setSellTogether(false);
                      syncVaultLinkSlots(quantity, false);
                    }
                  }}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--brand)]"
                />
              </label>
            </div>
          )}

          {/* Modal educativo do "Só vende junto" */}
          <ConfirmModal
            open={bundleModalOpen}
            onClose={() => setBundleModalOpen(false)}
            title="Vender separado costuma ser mais fácil"
            description="Antes de travar o lote completo, considere:"
          >
            <div className="space-y-4">
              <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-fg-muted">
                <li>
                  <strong className="text-fg">Mais compradores:</strong> a
                  maioria das pessoas procura 1 ou 2 ingressos por vez.
                </li>
                <li>
                  <strong className="text-fg">Venda parcial garantida:</strong>{" "}
                  você já garante o valor de cada unidade vendida sem esperar
                  alguém querer todas.
                </li>
                <li>
                  <strong className="text-fg">Quando faz sentido manter:</strong>{" "}
                  mesas fechadas, camarotes em grupo ou assentos numerados em
                  par.
                </li>
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setSellTogether(false);
                    syncVaultLinkSlots(quantity, false);
                    setBundleModalOpen(false);
                  }}
                >
                  Vender separado
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setSellTogether(true);
                    setAcceptsOffers(false);
                    syncVaultLinkSlots(quantity, true);
                    setBundleModalOpen(false);
                  }}
                >
                  Manter todos juntos
                </Button>
              </div>
            </div>
          </ConfirmModal>

          {/* Entrega digital + Cofre Automático (apenas nas bilheterias compatíveis) */}
          <div className="border-t border-border pt-4 space-y-4">
            <Field
              label="Como você vai entregar o ingresso digital"
              required
              hint="Toda entrega é registrada no pedido para liberar a custódia."
            >
              <Select
                name="deliveryMethod"
                value={selectedDeliveryMethod}
                onChange={(e) => setSelectedDeliveryMethod(e.target.value)}
              >
                {DELIVERY_METHODS.map((method) => (
                  <option key={method.value} value={method.value}>
                    {method.label}
                  </option>
                ))}
              </Select>
            </Field>

            {!vaultPolicy.supported && vaultPolicy.alternativeMethodHint && (
              <p className="rounded-xl border border-dashed border-border bg-bg px-3.5 py-2.5 text-xs text-fg-muted">
                {vaultPolicy.alternativeMethodHint}
              </p>
            )}

            {vaultPolicy.supported && (
              <div className="rounded-xl border border-[color-mix(in_srgb,var(--brand)_35%,transparent)] bg-[color-mix(in_srgb,var(--brand)_8%,transparent)] p-4 space-y-4">
                <label className="flex cursor-pointer items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-fg">
                      <Lock
                        className="h-4 w-4 shrink-0 text-[color:var(--brand)]"
                        aria-hidden
                      />
                      Cofre de Entrega Instantânea (opcional)
                      <Badge tone="success">
                        <Zap className="h-3 w-3" aria-hidden /> Automático
                      </Badge>
                    </p>
                    <p className="mt-1 text-xs text-fg-muted">
                      Deposite o ingresso da{" "}
                      <strong className="text-fg">
                        {vaultPolicy.boxOfficeName}
                      </strong>{" "}
                      agora e o Zayora entrega sozinho ao comprador assim que o
                      pagamento for aprovado — sem depender de você estar online.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={effectiveVaultEnabled}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setVaultEnabled(checked);
                      if (checked) syncVaultLinkSlots(quantity, sellTogether);
                    }}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--brand)]"
                  />
                </label>

                {effectiveVaultEnabled && (
                  <div className="space-y-3.5 border-t border-[color-mix(in_srgb,var(--brand)_25%,transparent)] pt-3.5">
                    <input type="hidden" name="vaultEnabled" value="on" />

                    <p className="rounded-lg bg-bg px-3 py-2 text-xs text-fg-muted">
                      <strong className="text-fg">Como preparar:</strong>{" "}
                      {vaultPolicy.instructions}
                    </p>

                    {vaultPolicy.kind === "LINK" ? (
                      <div className="space-y-2.5">
                        {vaultLinks.map((linkVal, idx) => (
                          <Field
                            key={idx}
                            label={
                              quantity === 1
                                ? `Link oficial de transferência (${vaultPolicy.boxOfficeName})`
                                : sellTogether
                                  ? `Link oficial de transferência ${idx + 1} do pacote`
                                  : `Link oficial — Ingresso ${idx + 1} de ${quantity}`
                            }
                            required
                          >
                            <div className="flex gap-2">
                              <Input
                                name="vaultLinks"
                                type="url"
                                required
                                value={linkVal}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setVaultLinks((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? val : item,
                                    ),
                                  );
                                }}
                                placeholder={vaultPolicy.examplePlaceholder}
                              />
                              {sellTogether && vaultLinks.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setVaultLinks((prev) =>
                                      prev.filter((_, i) => i !== idx),
                                    )
                                  }
                                  aria-label="Remover link"
                                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-bg text-fg-subtle hover:text-fg"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </Field>
                        ))}

                        {sellTogether && vaultLinks.length < quantity && (
                          <button
                            type="button"
                            onClick={() =>
                              setVaultLinks((prev) => [...prev, ""])
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-[color:var(--brand)] hover:underline"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden />
                            Adicionar mais um link do pacote ({vaultLinks.length}/
                            {quantity})
                          </button>
                        )}

                        <p className="text-[11px] leading-relaxed text-fg-subtle">
                          Segurança: cada link é criptografado com AES-256-GCM e
                          só é exibido ao comprador pagante. Não cancele o link
                          no app da {vaultPolicy.boxOfficeName} enquanto o
                          anúncio estiver ativo.
                        </p>
                      </div>
                    ) : quantity > 1 && !sellTogether ? (
                      <div className="rounded-xl border border-[color-mix(in_srgb,var(--warning)_40%,transparent)] bg-[color-mix(in_srgb,var(--warning)_12%,transparent)] p-3 text-xs space-y-2">
                        <p className="text-[color:var(--warning)]">
                          Para usar o Cofre Automático com arquivo PDF em{" "}
                          <strong>{quantity} ingressos</strong>, ative o pacote
                          fechado (para não entregar o mesmo PDF a compradores
                          separados) ou anuncie 1 ingresso por vez.
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setSellTogether(true);
                            setAcceptsOffers(false);
                          }}
                        >
                          Ativar “Somente vender todos juntos”
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <FileDropzone
                          name="vaultFile"
                          accept="application/pdf,image/png,image/jpeg,image/webp"
                          compact
                          label={`Arraste o PDF ou QR Code oficial da ${vaultPolicy.boxOfficeName}`}
                          hint="PDF, PNG, JPG ou WebP até 8 MB — guardado em cofre privado"
                        />
                        <p className="text-[11px] leading-relaxed text-fg-subtle">
                          O arquivo fica inacessível ao público e só é liberado
                          na tela do pedido depois que o pagamento entra em
                          custódia.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>
      )}

      {/* =====================================================================
          SEÇÃO 3: COMO VENDER (OPÇÕES DE VENDA + COMPROVANTE)
         ===================================================================== */}
      {hasEventReady && (
        <Card className="space-y-5 p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="gradient-brand flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white">
              3
            </span>
            <h2 className="font-display text-lg font-semibold text-fg">
              Como vender
            </h2>
          </div>

          {/* Acordeão de Opções de Venda (Negociação, Concorrência, Taxas, Valor Original) */}
          <div className="overflow-hidden rounded-xl border border-border bg-bg">
            <button
              type="button"
              aria-expanded={optionsExpanded}
              onClick={() => setOptionsExpanded((v) => !v)}
              className="flex w-full items-center justify-between gap-4 p-4 text-left transition hover:bg-surface-hover"
            >
              <div>
                <p className="text-sm font-semibold text-fg">
                  Opções de venda (negociação, concorrência e taxas)
                </p>
                <p className="mt-0.5 text-xs text-[color:var(--brand)]">
                  {optionsSummary}
                </p>
              </div>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-fg-muted transition-transform duration-200",
                  optionsExpanded && "rotate-180",
                )}
                aria-hidden
              />
            </button>

            {optionsExpanded && (
              <div className="divide-y divide-border border-t border-border px-4">
                {/* 1. Negociação (oculta se "Só vende junto" estiver ativo) */}
                {!sellTogether && (
                  <div className="py-4 space-y-3">
                    <label className="flex cursor-pointer items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-fg">
                          Aceitar propostas de preço
                        </p>
                        <p className="text-xs text-fg-muted">
                          Compradores poderão sugerir um valor menor e você
                          decide se aceita.
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={acceptsOffers}
                        onChange={(e) => setAcceptsOffers(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--brand)]"
                      />
                    </label>

                    {acceptsOffers && (
                      <Field
                        label="Aceitar automaticamente a partir de (opcional)"
                        hint="Propostas iguais ou acima desse valor são aceitas na hora, sem você precisar agir. As menores continuam chegando para você decidir."
                      >
                        <Input
                          name="autoAcceptMin"
                          inputMode="decimal"
                          value={autoAcceptMin}
                          onChange={(e) => setAutoAcceptMin(e.target.value)}
                          placeholder="R$ 0,00"
                        />
                      </Field>
                    )}
                  </div>
                )}

                {/* 2. Concorrência */}
                <div className="py-4 space-y-3.5">
                  <label className="flex cursor-pointer items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-fg">
                        Reagir a concorrente mais barato
                      </p>
                      <p className="text-xs text-fg-muted">
                        {reactCompetitor
                          ? "Ligado: escolha abaixo quando e como reagir."
                          : "Desligado: seu preço fica fixo como está."}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={reactCompetitor}
                      onChange={(e) => setReactCompetitor(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--brand)]"
                    />
                  </label>

                  {reactCompetitor && (
                    <div className="space-y-3 rounded-xl border border-border bg-surface p-3.5">
                      <div>
                        <p className="mb-1.5 text-xs font-semibold text-fg">
                          Quando agir?
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {(
                            [
                              {
                                key: "PUBLISH" as const,
                                title: "Se publicarem",
                                desc: "Reage assim que um ingresso igual aparecer mais barato.",
                              },
                              {
                                key: "SALE" as const,
                                title: "Se venderem",
                                desc: "Só reage quando um ingresso igual for vendido mais barato.",
                              },
                            ]
                          ).map((opt) => (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => setCompetitorWhen(opt.key)}
                              className={cn(
                                "rounded-xl border p-2.5 text-left text-xs transition",
                                competitorWhen === opt.key
                                  ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_12%,transparent)]"
                                  : "border-border bg-bg",
                              )}
                            >
                              <span className="block font-semibold text-fg">
                                {opt.title}
                              </span>
                              <span className="mt-0.5 block text-[11px] text-fg-muted">
                                {opt.desc}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="mb-1.5 text-xs font-semibold text-fg">
                          O que fazer?
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {(
                            [
                              {
                                key: "NOTIFY" as const,
                                title: "Só me avisar",
                                desc: "Você recebe notificação e decide se ajusta.",
                              },
                              {
                                key: "UNDERCUT" as const,
                                title: "Baixar meu preço sozinho",
                                desc: "Fica R$ 1,00 abaixo do concorrente até seu mínimo.",
                              },
                            ]
                          ).map((opt) => (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => setCompetitorAction(opt.key)}
                              className={cn(
                                "rounded-xl border p-2.5 text-left text-xs transition",
                                competitorAction === opt.key
                                  ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_12%,transparent)]"
                                  : "border-border bg-bg",
                              )}
                            >
                              <span className="block font-semibold text-fg">
                                {opt.title}
                              </span>
                              <span className="mt-0.5 block text-[11px] text-fg-muted">
                                {opt.desc}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {competitorAction === "UNDERCUT" && (
                        <Field
                          label="Preço mínimo que aceito vender (R$)"
                          required
                          hint="Nunca baixaremos o preço do seu ingresso para menos que isso."
                        >
                          <Input
                            name="minPrice"
                            inputMode="decimal"
                            required
                            value={minPrice}
                            onChange={(e) => setMinPrice(e.target.value)}
                            placeholder="R$ 0,00"
                          />
                        </Field>
                      )}
                    </div>
                  )}
                </div>

                {/* 3. Assumir taxa do comprador */}
                <div className="py-4">
                  <label className="flex cursor-pointer items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-fg">
                        Assumir a tarifa do comprador
                        <Badge tone="success">Selo Sem taxa</Badge>
                      </p>
                      <p className="mt-0.5 text-xs text-fg-muted">
                        Seu anúncio ganha o selo <strong>“Sem taxa”</strong> e
                        prioridade na página do evento. A tarifa de
                        processamento do pagamento sai do seu repasse apenas
                        quando vendido.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={absorbsBuyerFee}
                      onChange={(e) => setAbsorbsBuyerFee(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--brand)]"
                    />
                  </label>
                </div>

                {/* 4. Valor original na bilheteria */}
                <div className="py-4">
                  <Field
                    label="Valor original do ingresso na bilheteria (opcional)"
                    hint="Preço pago no canal oficial. Fica visível para o comprador como referência."
                  >
                    <Input
                      name="originalPrice"
                      inputMode="decimal"
                      value={originalPrice}
                      onChange={(e) => setOriginalPrice(e.target.value)}
                      placeholder="R$ 0,00"
                    />
                  </Field>
                </div>
              </div>
            )}
          </div>

          <Field
            label="Comprovante de compra (opcional)"
            hint="Anexar o comprovante acelera a aprovação e aumenta a confiança."
          >
            <FileDropzone
              name="proof"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              compact
              label="Arraste o comprovante de compra ou clique para anexar"
              hint="PDF, PNG, JPG ou WebP até 8 MB (acesso privado)"
            />
          </Field>

          <Field label="Observações (opcional)">
            <Textarea
              name="notes"
              rows={2}
              placeholder="Ex.: transfiro pelo app oficial em até 30 minutos após a compra."
            />
          </Field>

          <Feedback state={state} />

          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? "Publicando..." : "Anunciar ingresso"}
          </Button>

          <p className="text-center text-xs text-fg-subtle">
            Sem custo para anunciar. A taxa de{" "}
            {Math.round(PLATFORM_FEE_RATE * 100)}% só é cobrada quando a venda é
            concluída.
          </p>
        </Card>
      )}
    </form>
  );
}

function WantedForm({ initialEvent }: { initialEvent: EventOption | null }) {
  const [state, action, pending] = useActionState<ListingState, FormData>(
    createWantedAlert,
    undefined,
  );

  const [activeEvent, setActiveEvent] = useState<EventOption | null>(
    initialEvent,
  );
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [sector, setSector] = useState("");
  const [customSectorMode, setCustomSectorMode] = useState(false);
  const [category, setCategory] = useState("");
  const [customCategoryMode, setCustomCategoryMode] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [deliveryMethod, setDeliveryMethod] = useState("");
  const [rawMaxPrice, setRawMaxPrice] = useState("");

  const availableDates = useMemo(() => {
    return activeEvent?.dates?.length ? [...activeEvent.dates].sort() : [];
  }, [activeEvent]);

  const sectorChoices = useMemo(() => {
    return activeEvent?.sectors?.length
      ? activeEvent.sectors
      : ["Pista", "Pista Premium", "VIP", "Camarote"];
  }, [activeEvent]);

  const categoryChoices = useMemo(() => {
    const codes = activeEvent?.categories?.length
      ? activeEvent.categories
      : DEFAULT_TICKET_CATEGORIES.map((c) => c.value);
    return Array.from(new Set(codes));
  }, [activeEvent]);

  const avgMarketCents = useMemo(() => {
    if (!activeEvent?.marketPrices?.length) return null;
    const filtered = sector
      ? activeEvent.marketPrices.filter(
          (m) => m.sector?.toLowerCase() === sector.trim().toLowerCase(),
        )
      : activeEvent.marketPrices;
    const source = filtered.length ? filtered : activeEvent.marketPrices;
    const sum = source.reduce((acc, m) => acc + m.priceCents, 0);
    return Math.round(sum / source.length);
  }, [activeEvent, sector]);

  function handleEventChange(ev: EventOption | null) {
    setActiveEvent(ev);
    setSelectedDates([]);
    setSector("");
    setCustomSectorMode(false);
    setCategory("");
    setCustomCategoryMode(false);
  }

  function toggleDate(iso: string) {
    setSelectedDates((prev) =>
      prev.includes(iso) ? prev.filter((d) => d !== iso) : [...prev, iso].sort(),
    );
  }

  return (
    <form action={action} className="space-y-6">
      <input
        type="hidden"
        name="selectedDates"
        value={JSON.stringify(selectedDates)}
      />
      <input type="hidden" name="sector" value={sector} />
      <input type="hidden" name="ticketType" value={category} />
      <input type="hidden" name="quantity" value={quantity} />
      <input type="hidden" name="deliveryMethod" value={deliveryMethod} />

      <Card className="space-y-5 p-5 sm:p-6">
        <Field label="Qual evento você procura?" required>
          <EventPicker
            initial={initialEvent}
            onEventChange={(ev) => handleEventChange(ev)}
          />
        </Field>

        {activeEvent && (
          <>
            {/* Data do evento */}
            {availableDates.length > 0 && (
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-medium text-fg">
                    Data do evento
                  </label>
                  <button
                    type="button"
                    onClick={() => setSelectedDates([])}
                    className={cn(
                      "text-xs font-medium transition",
                      selectedDates.length === 0
                        ? "text-[color:var(--brand)]"
                        : "text-fg-subtle hover:text-fg",
                    )}
                  >
                    Qualquer data
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedDates([])}
                    aria-pressed={selectedDates.length === 0}
                    className={cn(
                      "rounded-pill border px-3.5 py-1.5 text-xs font-medium transition",
                      selectedDates.length === 0
                        ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-fg"
                        : "border-border bg-bg text-fg-muted hover:border-border-strong hover:text-fg",
                    )}
                  >
                    Qualquer data
                  </button>
                  {availableDates.map((iso) => {
                    const checked = selectedDates.includes(iso);
                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => toggleDate(iso)}
                        aria-pressed={checked}
                        className={cn(
                          "rounded-pill border px-3.5 py-1.5 text-xs font-medium transition",
                          checked
                            ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-fg"
                            : "border-border bg-bg text-fg-muted hover:border-border-strong hover:text-fg",
                        )}
                      >
                        {formatIsoDayLabel(iso)}
                      </button>
                    );
                  })}
                </div>
                {selectedDates.length >= 2 && (
                  <p className="mt-2.5 rounded-xl border border-[color-mix(in_srgb,var(--brand)_35%,transparent)] bg-[color-mix(in_srgb,var(--brand)_10%,transparent)] px-3 py-2 text-xs text-fg">
                    <Sparkles
                      className="mr-1.5 inline h-3.5 w-3.5 text-[color:var(--brand)]"
                      aria-hidden
                    />
                    <strong>Passaporte · {selectedDates.length} dias</strong> —
                    avisaremos sobre ingressos compatíveis com as datas marcadas.
                  </p>
                )}
              </div>
            )}

            {/* Tipo de ingresso / Setor */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="text-sm font-medium text-fg">
                  Tipo de ingresso / Setor
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (customSectorMode) {
                      setCustomSectorMode(false);
                      setSector("");
                    } else {
                      setCustomSectorMode(true);
                      setSector("");
                    }
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[color:var(--brand)] hover:underline"
                >
                  {customSectorMode ? (
                    "Voltar às opções"
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" aria-hidden /> Outro setor
                    </>
                  )}
                </button>
              </div>

              {customSectorMode ? (
                <Input
                  value={sector}
                  maxLength={50}
                  onChange={(e) => setSector(e.target.value)}
                  placeholder="Ex.: Pista Premium, Backstage, Cadeira Inferior..."
                />
              ) : (
                <div role="radiogroup" className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={sector === ""}
                    onClick={() => setSector("")}
                    className={cn(
                      "rounded-pill border px-3.5 py-1.5 text-xs font-medium transition",
                      sector === ""
                        ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-fg"
                        : "border-border bg-bg text-fg-muted hover:border-border-strong hover:text-fg",
                    )}
                  >
                    Qualquer setor
                  </button>
                  {sectorChoices.map((sec) => {
                    const active = sector === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setSector(sec)}
                        className={cn(
                          "rounded-pill border px-3.5 py-1.5 text-xs font-medium transition",
                          active
                            ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-fg"
                            : "border-border bg-bg text-fg-muted hover:border-border-strong hover:text-fg",
                        )}
                      >
                        {sec}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Categoria (Inteira, Meia, Solidária / Social) */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="text-sm font-medium text-fg">Categoria</label>
                <button
                  type="button"
                  onClick={() => {
                    if (customCategoryMode) {
                      setCustomCategoryMode(false);
                      setCategory("");
                    } else {
                      setCustomCategoryMode(true);
                      setCategory("");
                    }
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[color:var(--brand)] hover:underline"
                >
                  {customCategoryMode ? (
                    "Voltar às opções"
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" aria-hidden /> Outra
                      categoria
                    </>
                  )}
                </button>
              </div>

              {customCategoryMode ? (
                <Input
                  value={category}
                  maxLength={40}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Ex.: VIP Open Bar, Idoso, PCD..."
                />
              ) : (
                <div role="radiogroup" className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={category === ""}
                    onClick={() => setCategory("")}
                    className={cn(
                      "rounded-pill border px-3.5 py-1.5 text-xs font-medium transition",
                      category === ""
                        ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-fg"
                        : "border-border bg-bg text-fg-muted hover:border-border-strong hover:text-fg",
                    )}
                  >
                    Qualquer categoria
                  </button>
                  {categoryChoices.map((code) => {
                    const active = category === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setCategory(code)}
                        className={cn(
                          "rounded-pill border px-3.5 py-1.5 text-xs font-medium transition",
                          active
                            ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-fg"
                            : "border-border bg-bg text-fg-muted hover:border-border-strong hover:text-fg",
                        )}
                      >
                        {formatTicketCategory(code)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Forma de entrega preferida */}
            <div>
              <label className="mb-2 block text-sm font-medium text-fg">
                Forma de entrega preferida
              </label>
              <div role="radiogroup" className="flex flex-wrap gap-2">
                <button
                  type="button"
                  role="radio"
                  aria-checked={deliveryMethod === ""}
                  onClick={() => setDeliveryMethod("")}
                  className={cn(
                    "rounded-pill border px-3.5 py-1.5 text-xs font-medium transition",
                    deliveryMethod === ""
                      ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-fg"
                      : "border-border bg-bg text-fg-muted hover:border-border-strong hover:text-fg",
                  )}
                >
                  Qualquer entrega
                </button>
                {DELIVERY_METHODS.map((method) => {
                  const active = deliveryMethod === method.value;
                  return (
                    <button
                      key={method.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setDeliveryMethod(method.value)}
                      className={cn(
                        "rounded-pill border px-3.5 py-1.5 text-xs font-medium transition",
                        active
                          ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-fg"
                          : "border-border bg-bg text-fg-muted hover:border-border-strong hover:text-fg",
                      )}
                    >
                      {method.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Preço máximo e Quantidade */}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Preço máximo por ingresso (opcional)"
            hint={
              avgMarketCents
                ? `Média atual no evento: ${formatBRL(avgMarketCents)}. Deixe vazio para qualquer valor.`
                : "Deixe vazio para ser avisado de qualquer anúncio."
            }
          >
            <Input
              name="maxPrice"
              inputMode="decimal"
              value={rawMaxPrice}
              onChange={(e) => setRawMaxPrice(e.target.value)}
              placeholder="R$ 0,00"
            />
          </Field>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-fg">
              Quantos ingressos <span className="text-[color:var(--danger)]">*</span>
            </label>
            <div className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-bg px-2">
              <button
                type="button"
                aria-label="Diminuir quantidade"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted transition hover:bg-surface-hover hover:text-fg disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-[6.5rem] text-center font-display text-sm font-semibold text-fg">
                {quantity} ingresso{quantity > 1 ? "s" : ""}
              </span>
              <button
                type="button"
                aria-label="Aumentar quantidade"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                disabled={quantity >= 20}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted transition hover:bg-surface-hover hover:text-fg disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </Card>

      <Feedback state={state} />

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Salvando alerta..." : "Criar alerta de compra"}
      </Button>

      <p className="text-center text-xs text-fg-subtle">
        Avisamos por notificação assim que um ingresso compatível com seus filtros
        for publicado.
      </p>
    </form>
  );
}

export function AnnounceTabs({
  initialEvent,
  sellerVerified,
  defaultDocument,
  defaultPhone,
}: {
  initialEvent: EventOption | null;
  sellerVerified: boolean;
  defaultDocument: string | null;
  defaultPhone: string | null;
}) {
  const [tab, setTab] = useState<"vender" | "comprar">("vender");

  const tabs = [
    { key: "vender" as const, icon: Tag, label: "Vender", hint: "Quero vender" },
    {
      key: "comprar" as const,
      icon: BellRing,
      label: "Comprar",
      hint: "Quero ser avisado",
    },
  ];

  return (
    <>
      <div className="mb-8 grid grid-cols-2 gap-3">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            aria-pressed={tab === item.key}
            className={cn(
              "rounded-card border p-4 text-left transition",
              tab === item.key
                ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_10%,transparent)]"
                : "border-border bg-surface hover:border-border-strong",
            )}
          >
            <item.icon
              className={cn(
                "mb-2 h-5 w-5",
                tab === item.key
                  ? "text-[color:var(--brand)]"
                  : "text-fg-subtle",
              )}
              aria-hidden
            />
            <span className="block font-medium text-fg">{item.label}</span>
            <span className="block text-xs text-fg-muted">{item.hint}</span>
          </button>
        ))}
      </div>

      {tab === "vender" ? (
        sellerVerified ? (
          <SellForm initialEvent={initialEvent} />
        ) : (
          <SellerKycCard
            defaultDocument={defaultDocument}
            defaultPhone={defaultPhone}
          />
        )
      ) : (
        <WantedForm initialEvent={initialEvent} />
      )}
    </>
  );
}
