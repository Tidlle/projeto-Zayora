"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import {
  BadgeCheck,
  CalendarRange,
  Handshake,
  Lock,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Zap,
} from "lucide-react";
import { Avatar, Badge, Input, Select, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/interactive";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatBRL } from "@/lib/format";
import { DELIVERY_METHODS, formatTicketCategory } from "@/lib/domain";
import { startPurchase } from "@/app/pedidos/actions";
import { makeOffer, type ActionState } from "./actions";

export type PublicListing = {
  id: string;
  sellerId: string;
  sellerVerified: boolean;
  quantity: number;
  priceCents: number;
  previousPriceCents: number | null;
  originalPriceCents: number | null;
  ticketType: string;
  sector: string | null;
  eventDates: string[];
  acceptsOffers: boolean;
  hasAutoAccept: boolean;
  sellTogether: boolean;
  absorbsBuyerFee: boolean;
  vaultEnabled: boolean;
  deliveryMethod: string;
  physicalCity: string | null;
  physicalState: string | null;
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
  const router = useRouter();
  const [showOffer, setShowOffer] = useState(false);
  const { toast } = useToast();
  const [offerState, offerAction, offerPending] = useActionState<
    ActionState,
    FormData
  >(makeOffer, undefined);

  useEffect(() => {
    if (offerState?.orderCode) {
      toast({
        title: "Proposta aceita na hora!",
        description: "Redirecionando para você concluir o pagamento...",
        tone: "success",
      });
      router.push(`/pedidos/${offerState.orderCode}`);
      return;
    }
    if (offerState?.success) {
      toast({
        title: "Proposta enviada!",
        description: "O vendedor foi avisado e responderá em breve.",
        tone: "success",
      });
    }
  }, [offerState, router, toast]);

  const ticketLabel = formatTicketCategory(listing.ticketType);
  const delivery = DELIVERY_METHODS.find(
    (method) => method.value === listing.deliveryMethod,
  );
  const priceDropped =
    listing.previousPriceCents !== null &&
    listing.previousPriceCents > listing.priceCents;
  const isPremiumTier =
    listing.ticketType === "VIP" ||
    listing.ticketType === "CAMAROTE" ||
    /vip|camarote|backstage/i.test(listing.sector ?? "");

  return (
    <li
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const rect = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty(
          "--spot-x",
          `${e.clientX - rect.left}px`,
        );
        e.currentTarget.style.setProperty(
          "--spot-y",
          `${e.clientY - rect.top}px`,
        );
      }}
      className={cn(
        "spotlight-card rounded-card border border-border bg-surface p-4 shadow-soft transition hover:border-border-strong sm:p-5",
        isPremiumTier && "card-holographic",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 gap-3">
          <Link href={`/u/${listing.sellerId}`} className="shrink-0">
            <Avatar name={listing.sellerName} />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/u/${listing.sellerId}`}
                className="font-medium text-fg hover:text-[color:var(--brand)] hover:underline"
              >
                {listing.sellerName}
              </Link>
              {listing.sellerVerified && (
                <span
                  title="Identidade verificada (CPF e WhatsApp)"
                  className="inline-flex items-center gap-0.5 text-xs font-medium text-[color:var(--success)]"
                >
                  <BadgeCheck className="h-4 w-4" aria-hidden />
                </span>
              )}
            </div>
            <p className="text-xs text-fg-subtle">
              {listing.sellerSales > 0
                ? `${listing.sellerSales} venda(s) concluída(s)`
                : "Primeira venda na plataforma"}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge>{listing.quantity} disponível(is)</Badge>
              {listing.sector && (
                <Badge tone={isPremiumTier ? "brand" : "neutral"}>
                  {isPremiumTier && <Sparkles className="h-3 w-3" aria-hidden />}
                  {listing.sector}
                </Badge>
              )}
              <Badge>{ticketLabel}</Badge>
              {listing.eventDates.length >= 2 && (
                <Badge tone="brand">
                  <CalendarRange className="h-3 w-3" aria-hidden /> Passaporte ·{" "}
                  {listing.eventDates.length} dias
                </Badge>
              )}
              {listing.vaultEnabled && (
                <Badge tone="success">
                  <Zap className="h-3 w-3" aria-hidden /> Entrega instantânea
                </Badge>
              )}
              {listing.absorbsBuyerFee && (
                <Badge tone="success">
                  <Zap className="h-3 w-3" aria-hidden /> Sem taxa
                </Badge>
              )}
              {listing.sellTogether && listing.quantity > 1 && (
                <Badge tone="warn">
                  <Lock className="h-3 w-3" aria-hidden /> Só vende junto
                </Badge>
              )}
              {priceDropped && (
                <Badge tone="success">
                  <TrendingDown className="h-3 w-3" aria-hidden /> Preço baixou
                </Badge>
              )}
              {listing.acceptsOffers && !listing.sellTogether && (
                <Badge tone="brand">
                  <Handshake className="h-3 w-3" aria-hidden />{" "}
                  {listing.hasAutoAccept
                    ? "Aceite rápido de proposta"
                    : "Aceita proposta"}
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
          {priceDropped && (
            <p className="text-xs text-fg-subtle line-through">
              {formatBRL(listing.previousPriceCents!)}
            </p>
          )}
          <p className="font-display text-2xl font-semibold text-fg">
            {formatBRL(listing.priceCents)}
          </p>
          <p className="text-xs text-fg-subtle">
            {listing.sellTogether && listing.quantity > 1
              ? `cada · pacote ${formatBRL(listing.priceCents * listing.quantity)}`
              : listing.absorbsBuyerFee
                ? "por ingresso · sem taxa extra"
                : "por ingresso"}
          </p>
          {listing.originalPriceCents && (
            <p className="mt-0.5 text-[11px] text-fg-subtle">
              Valor oficial: {formatBRL(listing.originalPriceCents)}
            </p>
          )}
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
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-subtle">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {listing.vaultEnabled
              ? `Cofre Zayora: liberação automática após o pagamento (${delivery.label.toLowerCase()})`
              : `Entrega: ${delivery.label.toLowerCase()}`}
          </span>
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
            {listing.quantity > 1 && !listing.sellTogether ? (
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
              <input
                type="hidden"
                name="quantity"
                value={listing.sellTogether ? listing.quantity : 1}
              />
            )}
            <Button type="submit" className="flex-1">
              {listing.sellTogether && listing.quantity > 1
                ? `Comprar pacote (${listing.quantity} un.)`
                : "Comprar"}
            </Button>
          </form>

          {listing.acceptsOffers && !listing.sellTogether && (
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

      {showOffer && !isOwn && !listing.sellTogether && (
        <form action={offerAction} className="mt-4 space-y-3 rounded-xl bg-bg p-4">
          <input type="hidden" name="listingId" value={listing.id} />
          <input type="hidden" name="slug" value={slug} />
          <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
            <div>
              <label className="mb-1 block text-xs font-medium text-fg-muted">
                Valor por ingresso (menor que {formatBRL(listing.priceCents)})
              </label>
              <Input
                name="amount"
                inputMode="decimal"
                placeholder="Ex.: 100,00"
                aria-label="Valor da proposta por ingresso"
                required
              />
            </div>
            {listing.quantity > 1 ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-fg-muted">
                  Quantidade
                </label>
                <Select
                  name="quantity"
                  aria-label="Quantidade na proposta"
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
              </div>
            ) : (
              <input type="hidden" name="quantity" value={1} />
            )}
          </div>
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
