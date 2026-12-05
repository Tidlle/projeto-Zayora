"use client";

import { useState } from "react";
import {
  calcOrderAmounts,
  calcPaymentFeeCents,
  PLATFORM_FEE_RATE,
} from "@/lib/domain";
import { formatBRL, parseBRLToCents } from "@/lib/format";
import { Card, Input } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export function FeeCalculator() {
  const [mode, setMode] = useState<"seller" | "buyer">("seller");
  const [rawValue, setRawValue] = useState("200,00");

  const priceCents = parseBRLToCents(rawValue) ?? 0;
  const amounts = calcOrderAmounts(priceCents, 1);
  const pixFee = priceCents > 0 ? calcPaymentFeeCents(priceCents, "PIX") : 0;
  const cardFee = priceCents > 0 ? calcPaymentFeeCents(priceCents, "CARTAO") : 0;

  return (
    <Card className="p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-fg">
            Simule sua taxa na hora
          </h3>
          <p className="text-xs text-fg-muted">
            Sem letra miúda: veja exatamente quanto entra ou quanto sai.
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

      <div>
        <label className="mb-1.5 block text-xs font-medium text-fg-muted">
          Valor anunciado do ingresso (R$)
        </label>
        <Input
          value={rawValue}
          inputMode="decimal"
          onChange={(e) => setRawValue(e.target.value)}
          placeholder="200,00"
        />
      </div>

      {mode === "seller" ? (
        <dl className="space-y-2 rounded-xl bg-bg p-4 text-sm">
          <div className="flex justify-between text-fg-muted">
            <dt>Preço do anúncio</dt>
            <dd>{formatBRL(amounts.subtotalCents)}</dd>
          </div>
          <div className="flex justify-between text-fg-muted">
            <dt>Taxa Zayora ({Math.round(PLATFORM_FEE_RATE * 100)}%)</dt>
            <dd>− {formatBRL(amounts.feeCents)}</dd>
          </div>
          <div className="flex justify-between border-t border-border pt-2.5 font-medium text-fg">
            <dt>Você recebe líquido na carteira</dt>
            <dd className="font-display text-xl font-semibold text-[color:var(--success)]">
              {formatBRL(amounts.sellerPayoutCents)}
            </dd>
          </div>
        </dl>
      ) : (
        <dl className="space-y-2 rounded-xl bg-bg p-4 text-sm">
          <div className="flex justify-between text-fg-muted">
            <dt>Valor do ingresso (taxa Zayora R$ 0,00)</dt>
            <dd>{formatBRL(amounts.subtotalCents)}</dd>
          </div>
          <div className="flex justify-between border-t border-border pt-2.5 font-medium text-fg">
            <dt>Total pagando no Pix (+ {formatBRL(pixFee)})</dt>
            <dd className="font-display text-lg font-semibold text-[color:var(--success)]">
              {formatBRL(amounts.subtotalCents + pixFee)}
            </dd>
          </div>
          <div className="flex justify-between text-xs text-fg-muted">
            <dt>Total pagando no Cartão (+ {formatBRL(cardFee)})</dt>
            <dd>{formatBRL(amounts.subtotalCents + cardFee)}</dd>
          </div>
        </dl>
      )}
    </Card>
  );
}
