"use client";

import { useState } from "react";
import { ArrowRight, Minus, Plus, Sparkles, TrendingUp } from "lucide-react";
import {
  calcOrderAmounts,
  calcPaymentFeeCents,
  PLATFORM_FEE_RATE,
} from "@/lib/domain";
import { formatBRL, parseBRLToCents } from "@/lib/format";
import { ButtonLink } from "@/components/ui/button";
import { Badge, Card, Input } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

const PRESETS_CENTS = [10000, 20000, 35000, 60000];
const OTHER_PLATFORM_RATE = 0.2;

export function FeeCalculator() {
  const [mode, setMode] = useState<"seller" | "buyer">("seller");
  const [rawValue, setRawValue] = useState("250,00");
  const [quantity, setQuantity] = useState(1);
  const [absorbsFee, setAbsorbsFee] = useState(false);

  const unitCents = Math.min(5_000_00, Math.max(0, parseBRLToCents(rawValue) ?? 0));
  const subtotalCents = unitCents * quantity;
  const pixFee = subtotalCents > 0 ? calcPaymentFeeCents(subtotalCents, "PIX") : 0;
  const cardFee =
    subtotalCents > 0 ? calcPaymentFeeCents(subtotalCents, "CARTAO") : 0;

  const amounts = calcOrderAmounts(unitCents, quantity, pixFee, absorbsFee);
  const otherPlatformNetCents = Math.max(
    0,
    subtotalCents - Math.round(subtotalCents * OTHER_PLATFORM_RATE),
  );
  const extraGainCents = Math.max(
    0,
    amounts.sellerPayoutCents - otherPlatformNetCents,
  );

  const sliderCents = Math.min(150000, Math.max(3000, unitCents || 3000));
  const feePct = Math.round(PLATFORM_FEE_RATE * 100);
  const netPct = 100 - feePct;

  function applyCents(cents: number) {
    setRawValue((cents / 100).toFixed(2).replace(".", ","));
  }

  return (
    <Card className="ring-gradient space-y-6 p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[color:var(--brand)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            Simulador em tempo real
          </span>
          <h3 className="font-display text-xl font-semibold text-fg sm:text-2xl">
            {mode === "seller"
              ? "Quanto eu recebo se vender?"
              : "Quanto eu pago ao comprar?"}
          </h3>
          <p className="mt-0.5 text-xs text-fg-muted sm:text-sm">
            {mode === "seller"
              ? `Deslize ou digite o valor do ingresso e veja seus ${netPct}% líquidos via Pix.`
              : "Zero taxa de serviço da plataforma para o comprador — apenas a tarifa do meio de pagamento."}
          </p>
        </div>

        <div className="inline-flex rounded-pill border border-border bg-bg p-1 text-xs">
          <button
            type="button"
            onClick={() => setMode("seller")}
            className={cn(
              "rounded-pill px-3.5 py-1.5 font-medium transition",
              mode === "seller"
                ? "gradient-brand text-white"
                : "text-fg-muted hover:text-fg",
            )}
          >
            Quero vender
          </button>
          <button
            type="button"
            onClick={() => setMode("buyer")}
            className={cn(
              "rounded-pill px-3.5 py-1.5 font-medium transition",
              mode === "buyer"
                ? "gradient-brand text-white"
                : "text-fg-muted hover:text-fg",
            )}
          >
            Quero comprar
          </button>
        </div>
      </div>

      {/* Controles de Preço + Slider + Quantidade */}
      <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="space-y-2.5">
          <label className="block text-xs font-medium text-fg-muted">
            Valor por ingresso (R$)
          </label>
          <Input
            value={rawValue}
            inputMode="decimal"
            onChange={(e) => setRawValue(e.target.value)}
            placeholder="250,00"
            className="font-display text-base font-semibold"
          />
        </div>

        <div>
          <label className="mb-2.5 block text-xs font-medium text-fg-muted">
            Quantidade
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
            <span className="min-w-[4.5rem] text-center font-display text-sm font-semibold text-fg">
              {quantity} {quantity === 1 ? "un." : "uns."}
            </span>
            <button
              type="button"
              aria-label="Aumentar quantidade"
              onClick={() => setQuantity((q) => Math.min(10, q + 1))}
              disabled={quantity >= 10}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted transition hover:bg-surface-hover hover:text-fg disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Slider interativo + atalhos rápidos */}
      <div className="space-y-3">
        <input
          type="range"
          min={3000}
          max={150000}
          step={500}
          value={sliderCents}
          aria-label="Ajustar valor do ingresso"
          onChange={(e) => applyCents(Number(e.target.value))}
          className="h-2 w-full cursor-pointer accent-[color:var(--brand)]"
        />
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-fg-subtle">Valores rápidos:</span>
          {PRESETS_CENTS.map((preset) => {
            const active = unitCents === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => applyCents(preset)}
                className={cn(
                  "rounded-pill border px-3 py-1 text-xs font-medium transition",
                  active
                    ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_15%,transparent)] text-fg"
                    : "border-border bg-bg text-fg-muted hover:border-border-strong hover:text-fg",
                )}
              >
                {formatBRL(preset)}
              </button>
            );
          })}
        </div>
      </div>

      {mode === "seller" ? (
        <div className="space-y-4">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-bg px-4 py-3">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-fg sm:text-sm">
                Simular com Selo “Sem taxa”
                <Badge tone="success">Destaque na vitrine</Badge>
              </p>
              <p className="text-xs text-fg-subtle">
                Você assume a tarifa Pix do comprador ({formatBRL(pixFee)}) para
                vender mais rápido.
              </p>
            </div>
            <input
              type="checkbox"
              checked={absorbsFee}
              onChange={(e) => setAbsorbsFee(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-[color:var(--brand)]"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[color-mix(in_srgb,var(--success)_40%,transparent)] bg-[color-mix(in_srgb,var(--success)_8%,transparent)] p-4">
              <p className="text-xs font-medium text-fg-muted">
                Você recebe via Pix no Zayora
              </p>
              <p className="mt-1 font-display text-3xl font-semibold text-[color:var(--success)]">
                {formatBRL(amounts.sellerPayoutCents)}
              </p>
              <p className="mt-1.5 text-xs text-fg-subtle">
                Subtotal {formatBRL(amounts.subtotalCents)} − taxa {feePct}% (
                {formatBRL(amounts.feeCents)})
                {absorbsFee && pixFee > 0
                  ? ` − Pix (${formatBRL(pixFee)})`
                  : ""}
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-border bg-bg p-4">
              <div>
                <p className="text-xs font-medium text-fg-muted">
                  Em plataformas tradicionais (até 20%)
                </p>
                <p className="mt-1 font-display text-2xl font-semibold text-fg-muted line-through">
                  {formatBRL(otherPlatformNetCents)}
                </p>
              </div>
              {extraGainCents > 0 && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[color:var(--success)]">
                  <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Você coloca +{formatBRL(extraGainCents)} a mais no bolso aqui
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-fg-subtle">
              Anunciar é grátis — a taxa só existe quando o ingresso é vendido.
            </p>
            <ButtonLink href="/anunciar" size="md">
              Anunciar grátis agora <ArrowRight className="h-4 w-4" aria-hidden />
            </ButtonLink>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <dl className="space-y-2.5 rounded-xl border border-border bg-bg p-4 text-sm">
            <div className="flex justify-between gap-3 text-fg-muted">
              <dt>
                Ingressos ({quantity}× {formatBRL(unitCents)})
              </dt>
              <dd className="font-medium text-fg">
                {formatBRL(amounts.subtotalCents)}
              </dd>
            </div>
            <div className="flex justify-between gap-3 text-fg-muted">
              <dt>Taxa de serviço Zayora p/ comprador</dt>
              <dd className="font-medium text-[color:var(--success)]">
                Grátis (R$ 0,00)
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-border pt-2.5 font-medium text-fg">
              <dt>Total no Pix (+ tarifa gateway {formatBRL(pixFee)})</dt>
              <dd className="font-display text-xl font-semibold text-[color:var(--success)]">
                {formatBRL(amounts.subtotalCents + pixFee)}
              </dd>
            </div>
            <div className="flex justify-between gap-3 text-xs text-fg-muted">
              <dt>Total no Cartão (+ {formatBRL(cardFee)})</dt>
              <dd>{formatBRL(amounts.subtotalCents + cardFee)}</dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-fg-subtle">
              Em anúncios com selo <strong>Sem taxa</strong>, até a tarifa do
              Pix/Cartão sai R$ 0,00 para você.
            </p>
            <ButtonLink href="/eventos" variant="secondary" size="md">
              Explorar ingressos <ArrowRight className="h-4 w-4" aria-hidden />
            </ButtonLink>
          </div>
        </div>
      )}
    </Card>
  );
}
