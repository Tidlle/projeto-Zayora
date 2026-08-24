"use client";

import { useActionState, useState } from "react";
import { Handshake, ShieldCheck } from "lucide-react";
import { Avatar, Badge, Input, Select, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { formatBRL } from "@/lib/format";
import { DELIVERY_METHODS, TICKET_TYPES } from "@/lib/domain";
import { startPurchase } from "@/app/pedidos/actions";
import { makeOffer, type ActionState } from "./actions";

export type PublicListing = {
  id: string;
  quantity: number;
  priceCents: number;
  ticketType: string;
  sector: string | null;
  acceptsOffers: boolean;
  deliveryMethod: string;
  notes: string | null;
  sellerName: string;
  sellerSales: number;
  fairPrice: {
    verdict: "abaixo" | "justo" | "acima";
    explanation: string;
  } | null;
};

const verdictTone = {
  abaixo: "success",
  justo: "info",
  acima: "warn",
} as const;

const verdictLabel = {
  abaixo: "Abaixo do mercado",
  justo: "Preço justo",
  acima: "Acima do mercado",
} as const;

export function ListingCard({
  listing,
  slug,
  isOwn,
}: {
  listing: PublicListing;
  slug: string;
  isOwn: boolean;
}) {
  const [showOffer, setShowOffer] = useState(false);
  const [offerState, offerAction, offerPending] = useActionState<
    ActionState,
    FormData
  >(makeOffer, undefined);

  const ticketLabel =
    TICKET_TYPES.find((type) => type.value === listing.ticketType)?.label ??
    listing.ticketType;
  const delivery = DELIVERY_METHODS.find(
    (method) => method.value === listing.deliveryMethod,
  );

  return (
    <li className="rounded-card border border-border bg-surface p-4 shadow-soft sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 gap-3">
          <Avatar name={listing.sellerName} />
          <div className="min-w-0">
            <p className="font-medium text-fg">{listing.sellerName}</p>
            <p className="text-xs text-fg-subtle">
              {listing.sellerSales > 0
                ? `${listing.sellerSales} venda(s) concluída(s)`
                : "Primeira venda na plataforma"}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge>{listing.quantity} disponível(is)</Badge>
              <Badge>{ticketLabel}</Badge>
              {listing.sector && <Badge>{listing.sector}</Badge>}
              {listing.acceptsOffers && (
                <Badge tone="brand">
                  <Handshake className="h-3 w-3" aria-hidden /> Aceita proposta
                </Badge>
              )}
              {listing.fairPrice && (
                <Badge tone={verdictTone[listing.fairPrice.verdict]}>
                  {verdictLabel[listing.fairPrice.verdict]}
                </Badge>
              )}
            </div>
          </div>
        </div>

        <div className="text-right">
          <p className="font-display text-2xl font-semibold text-fg">
            {formatBRL(listing.priceCents)}
          </p>
          <p className="text-xs text-fg-subtle">por ingresso</p>
        </div>
      </div>

      {listing.notes && (
        <p className="mt-3 rounded-xl bg-bg px-3 py-2 text-sm text-fg-muted">
          {listing.notes}
        </p>
      )}

      {listing.fairPrice && (
        <p className="mt-3 text-xs text-fg-subtle">
          {listing.fairPrice.explanation}
        </p>
      )}

      {delivery && (
        <p className="mt-3 flex items-start gap-1.5 text-xs text-fg-subtle">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          Entrega: {delivery.label.toLowerCase()} — {delivery.hint}
        </p>
      )}

      {isOwn ? (
        <p className="mt-4 rounded-xl border border-dashed border-border px-3 py-2 text-center text-sm text-fg-subtle">
          Este anúncio é seu.
        </p>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <form action={startPurchase} className="flex flex-1 items-center gap-2">
            <input type="hidden" name="listingId" value={listing.id} />
            <input type="hidden" name="slug" value={slug} />
            {listing.quantity > 1 ? (
              <Select
                name="quantity"
                aria-label="Quantidade"
                className="h-11 w-24"
                defaultValue="1"
              >
                {Array.from({ length: listing.quantity }, (_, i) => i + 1).map(
                  (n) => (
                    <option key={n} value={n}>
                      {n} un.
                    </option>
                  ),
                )}
              </Select>
            ) : (
              <input type="hidden" name="quantity" value={1} />
            )}
            <Button type="submit" className="flex-1">
              Comprar
            </Button>
          </form>

          {listing.acceptsOffers && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowOffer((value) => !value)}
            >
              Fazer proposta
            </Button>
          )}
        </div>
      )}

      {showOffer && !isOwn && (
        <form action={offerAction} className="mt-4 space-y-3 rounded-xl bg-bg p-4">
          <input type="hidden" name="listingId" value={listing.id} />
          <input type="hidden" name="slug" value={slug} />
          <Input
            name="amount"
            inputMode="decimal"
            placeholder={`Sua proposta — menos de ${formatBRL(listing.priceCents)}`}
            aria-label="Valor da proposta"
            required
          />
          <Textarea
            name="message"
            rows={2}
            placeholder="Mensagem para o vendedor (opcional)"
            aria-label="Mensagem"
          />
          {offerState?.error && (
            <p className="text-xs text-[color:var(--danger)]">{offerState.error}</p>
          )}
          {offerState?.success && (
            <p className="text-xs text-[color:var(--success)]">
              {offerState.success}
            </p>
          )}
          <Button type="submit" size="sm" disabled={offerPending}>
            {offerPending ? "Enviando..." : "Enviar proposta"}
          </Button>
        </form>
      )}
    </li>
  );
}
