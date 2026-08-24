"use client";

import { useActionState, useRef, useState } from "react";
import { BellRing, ImageUp, Loader2, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AiBadge,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { DELIVERY_METHODS, TICKET_TYPES } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { EventPicker, type EventOption } from "./event-picker";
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
};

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
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="ring-gradient rounded-xl bg-bg p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-fg">
            <AiBadge /> Preencher a partir de um print
          </p>
          <p className="mt-1 text-xs text-fg-muted">
            Envie o print do ingresso ou do evento e completamos os campos para
            você conferir.
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={loading}
          onClick={() => inputRef.current?.click()}
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Lendo...
            </>
          ) : (
            <>
              <ImageUp className="h-4 w-4" aria-hidden /> Enviar print
            </>
          )}
        </Button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) upload(file);
          event.target.value = "";
        }}
      />

      {error && (
        <p className="mt-3 text-xs text-[color:var(--danger)]">{error}</p>
      )}
    </div>
  );
}

function SellForm({ initialEvent }: { initialEvent: EventOption | null }) {
  const [state, action, pending] = useActionState<ListingState, FormData>(
    createListing,
    undefined,
  );
  const [extraction, setExtraction] = useState<Extraction | null>(null);
  // Trocar a key remonta o picker com os dados lidos pela IA.
  const [pickerKey, setPickerKey] = useState(0);

  const selected: EventOption | null =
    extraction?.matchedEventId && extraction.matchedEventTitle
      ? {
          id: extraction.matchedEventId,
          slug: "",
          title: extraction.matchedEventTitle,
          subtitle: "Identificado a partir do seu print",
        }
      : initialEvent;

  return (
    <form action={action} className="space-y-6">
      <ScreenshotReader
        onResult={(result) => {
          setExtraction(result);
          setPickerKey((key) => key + 1);
        }}
      />

      {extraction && extraction.confidence < 0.4 && (
        <p className="text-xs text-fg-subtle">
          A leitura ficou com baixa confiança — confira todos os campos antes de
          publicar.
        </p>
      )}

      <Field label="Evento" required>
        <EventPicker
          key={pickerKey}
          initial={selected}
          prefill={{
            title: extraction?.eventTitle,
            date: extraction?.eventDate,
            city: extraction?.city,
          }}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Preço por ingresso" required hint="Ex.: 250,00">
          <Input
            name="price"
            inputMode="decimal"
            required
            defaultValue={
              extraction?.priceCents
                ? (extraction.priceCents / 100).toFixed(2)
                : ""
            }
            placeholder="R$ 0,00"
          />
        </Field>

        <Field label="Quantidade" required>
          <Select
            name="quantity"
            defaultValue={String(extraction?.quantity ?? 1)}
          >
            {Array.from({ length: 20 }, (_, index) => index + 1).map((n) => (
              <option key={n} value={n}>
                {n} ingresso{n > 1 ? "s" : ""}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo de ingresso" required>
          <Select
            name="ticketType"
            defaultValue={
              TICKET_TYPES.some((type) => type.value === extraction?.ticketType)
                ? extraction!.ticketType!
                : "INTEIRA"
            }
          >
            {TICKET_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Setor (opcional)">
          <Input
            name="sector"
            defaultValue={extraction?.sector ?? ""}
            placeholder="Ex.: Pista Premium"
          />
        </Field>
      </div>

      <Field
        label="Como você vai entregar"
        required
        hint="Toda entrega é registrada na plataforma para liberar a custódia."
      >
        <Select name="deliveryMethod" defaultValue="TRANSFERENCIA">
          {DELIVERY_METHODS.map((method) => (
            <option key={method.value} value={method.value}>
              {method.label}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        label="Comprovante de compra (opcional)"
        hint="Anexar o comprovante acelera a aprovação e aumenta a confiança do comprador."
      >
        <input
          type="file"
          name="proof"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          className="block w-full text-sm text-fg-muted file:mr-3 file:rounded-pill file:border-0 file:bg-surface-hover file:px-4 file:py-2 file:text-sm file:font-medium file:text-fg hover:file:bg-border"
        />
      </Field>

      <Field label="Observações (opcional)">
        <Textarea
          name="notes"
          rows={3}
          placeholder="Ex.: transfiro pelo app da bilheteria em até 1 hora após a compra."
        />
      </Field>

      <label className="flex items-start gap-2.5 text-sm text-fg-muted">
        <input
          type="checkbox"
          name="acceptsOffers"
          className="mt-0.5 h-4 w-4 accent-[color:var(--brand)]"
        />
        <span>
          Aceito receber propostas de valor menor que o preço anunciado.
        </span>
      </label>

      <Feedback state={state} />

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Publicando..." : "Publicar anúncio"}
      </Button>

      <p className="text-center text-xs text-fg-subtle">
        Sem custo para anunciar. A taxa de 3% só é cobrada quando a venda é
        concluída.
      </p>
    </form>
  );
}

function WantedForm({ initialEvent }: { initialEvent: EventOption | null }) {
  const [state, action, pending] = useActionState<ListingState, FormData>(
    createWantedAlert,
    undefined,
  );

  return (
    <form action={action} className="space-y-6">
      <Field label="Qual evento você procura?" required>
        <EventPicker initial={initialEvent} allowCreate={false} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Preço máximo (opcional)"
          hint="Deixe vazio para ser avisado de qualquer anúncio."
        >
          <Input name="maxPrice" inputMode="decimal" placeholder="R$ 0,00" />
        </Field>

        <Field label="Quantos ingressos" required>
          <Select name="quantity" defaultValue="1">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n} ingresso{n > 1 ? "s" : ""}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Feedback state={state} />

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Salvando..." : "Criar alerta"}
      </Button>

      <p className="text-center text-xs text-fg-subtle">
        Avisamos por notificação assim que um ingresso dentro do seu limite for
        publicado.
      </p>
    </form>
  );
}

export function AnnounceTabs({
  initialEvent,
}: {
  initialEvent: EventOption | null;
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
        <SellForm initialEvent={initialEvent} />
      ) : (
        <WantedForm initialEvent={initialEvent} />
      )}
    </>
  );
}
