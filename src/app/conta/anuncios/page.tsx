import type { Metadata } from "next";
import Link from "next/link";
import { Megaphone, Sparkles } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatBRL, formatDateShort, publicName, relativeTime } from "@/lib/format";
import {
  LISTING_STATUS_LABEL,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_TONE,
  formatTicketCategory,
  type ListingStatus,
  type OrderStatus,
} from "@/lib/domain";
import { Badge, Card, EmptyState, Input } from "@/components/ui/primitives";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  acceptOffer,
  cancelListing,
  rejectOffer,
  updateListingPrice,
} from "../actions";

export const metadata: Metadata = { title: "Meus anúncios" };

const statusTone: Record<ListingStatus, "neutral" | "info" | "success" | "warn" | "danger"> = {
  PENDING: "warn",
  APPROVED: "success",
  REJECTED: "danger",
  SOLD: "info",
  CANCELLED: "neutral",
};

export default async function ListingsPage() {
  const user = await requireUser();

  const [listings, sales] = await Promise.all([
    prisma.listing.findMany({
      where: { sellerId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        event: true,
        offers: {
          where: { status: "PENDING" },
          orderBy: { amountCents: "desc" },
          include: { buyer: { select: { name: true } } },
        },
      },
    }),
    prisma.order.findMany({
      where: { sellerId: user.id },
      orderBy: { createdAt: "desc" },
      include: { event: true },
    }),
  ]);

  return (
    <div className="space-y-10">
      <section>
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold text-fg">
            Anúncios
          </h2>
          <ButtonLink href="/anunciar" size="sm">
            Novo anúncio
          </ButtonLink>
        </div>

        {listings.length ? (
          <ul className="space-y-4">
            {listings.map((listing) => {
              const status = listing.status as ListingStatus;
              const ticketLabel = formatTicketCategory(listing.ticketType);
              let datesCount = 0;
              if (listing.eventDates) {
                try {
                  const parsed = JSON.parse(listing.eventDates);
                  if (Array.isArray(parsed)) datesCount = parsed.length;
                } catch {
                  datesCount = 0;
                }
              }

              return (
                <li key={listing.id}>
                  <Card className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <Link
                          href={`/eventos/${listing.event.slug}`}
                          className="font-medium text-fg hover:underline"
                        >
                          {listing.event.title}
                        </Link>
                        <p className="mt-0.5 text-sm text-fg-muted">
                          {formatDateShort(listing.event.date)} · {ticketLabel}
                          {listing.sector ? ` · ${listing.sector}` : ""} ·{" "}
                          {listing.quantity} disponível(is)
                          {listing.sellTogether ? " · só vende junto" : ""}
                        </p>
                        <p className="mt-1 text-xs text-fg-subtle">
                          Criado {relativeTime(listing.createdAt)}
                        </p>
                        {(listing.vaultEnabled ||
                          listing.absorbsBuyerFee ||
                          listing.autoAcceptMinCents ||
                          listing.competitorRule !== "OFF" ||
                          datesCount > 1) && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {listing.vaultEnabled && (
                              <Badge tone="success">
                                Cofre · Entrega instantânea
                              </Badge>
                            )}
                            {datesCount > 1 && (
                              <Badge tone="brand">
                                Passaporte · {datesCount} dias
                              </Badge>
                            )}
                            {listing.absorbsBuyerFee && (
                              <Badge tone="success">Sem taxa p/ comprador</Badge>
                            )}
                            {listing.autoAcceptMinCents && (
                              <Badge tone="info">
                                Aceite auto &ge; {formatBRL(listing.autoAcceptMinCents)}
                              </Badge>
                            )}
                            {listing.competitorRule !== "OFF" && (
                              <Badge tone="neutral">
                                {listing.competitorRule.startsWith("UNDERCUT")
                                  ? `Auto-ajuste${listing.minPriceCents ? ` (mín. ${formatBRL(listing.minPriceCents)})` : ""}`
                                  : "Alerta de concorrente"}
                              </Badge>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-display text-lg font-semibold text-fg">
                          {formatBRL(listing.priceCents)}
                        </p>
                        <Badge tone={statusTone[status]} className="mt-1.5">
                          {LISTING_STATUS_LABEL[status]}
                        </Badge>
                      </div>
                    </div>

                    {listing.aiFairPriceCents && (
                      <p className="mt-3 flex items-center gap-1.5 text-xs text-fg-subtle">
                        <Sparkles
                          className="h-3.5 w-3.5 text-[color:var(--brand)]"
                          aria-hidden
                        />
                        Preço de referência estimado:{" "}
                        {formatBRL(listing.aiFairPriceCents)}
                      </p>
                    )}

                    {status === "PENDING" && listing.aiRiskReason && (
                      <p className="mt-2 text-xs text-fg-subtle">
                        Em análise da equipe — {listing.aiRiskReason}
                      </p>
                    )}

                    {listing.offers.length > 0 && (
                      <div className="mt-4 space-y-2 rounded-xl bg-bg p-3.5">
                        <p className="text-sm font-medium text-fg">
                          Propostas recebidas
                        </p>
                        {listing.offers.map((offer) => (
                          <div
                            key={offer.id}
                            className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-2.5 first:border-0 first:pt-0"
                          >
                            <div className="min-w-0">
                              <p className="text-sm text-fg">
                                {publicName(offer.buyer.name)} ofereceu{" "}
                                <strong>{formatBRL(offer.amountCents)}</strong>{" "}
                                por ingresso ({offer.quantity} un.)
                              </p>
                              {offer.message && (
                                <p className="text-xs text-fg-subtle">
                                  “{offer.message}”
                                </p>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <form action={acceptOffer}>
                                <input
                                  type="hidden"
                                  name="offerId"
                                  value={offer.id}
                                />
                                <Button type="submit" size="sm">
                                  Aceitar
                                </Button>
                              </form>
                              <form action={rejectOffer}>
                                <input
                                  type="hidden"
                                  name="offerId"
                                  value={offer.id}
                                />
                                <Button type="submit" size="sm" variant="ghost">
                                  Recusar
                                </Button>
                              </form>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {["PENDING", "APPROVED"].includes(status) && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                        {status === "APPROVED" && (
                          <form
                            action={updateListingPrice}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="hidden"
                              name="listingId"
                              value={listing.id}
                            />
                            <Input
                              name="price"
                              inputMode="decimal"
                              defaultValue={(listing.priceCents / 100)
                                .toFixed(2)
                                .replace(".", ",")}
                              aria-label="Novo preço por ingresso"
                              className="h-9 w-32 text-xs"
                            />
                            <Button type="submit" variant="secondary" size="sm">
                              Atualizar preço
                            </Button>
                          </form>
                        )}
                        <form action={cancelListing}>
                          <input
                            type="hidden"
                            name="listingId"
                            value={listing.id}
                          />
                          <Button type="submit" variant="ghost" size="sm">
                            Cancelar anúncio
                          </Button>
                        </form>
                      </div>
                    )}
                  </Card>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            icon={<Megaphone className="h-8 w-8" />}
            title="Você ainda não tem anúncios"
            description="Anuncie o ingresso que você não vai usar e receba com segurança."
            action={<ButtonLink href="/anunciar">Anunciar ingresso</ButtonLink>}
          />
        )}
      </section>

      {sales.length > 0 && (
        <section>
          <h2 className="mb-5 font-display text-xl font-semibold text-fg">
            Vendas
          </h2>
          <ul className="space-y-3">
            {sales.map((sale) => {
              const status = sale.status as OrderStatus;
              return (
                <li key={sale.id}>
                  <Link href={`/pedidos/${sale.code}`}>
                    <Card className="flex flex-wrap items-center justify-between gap-4 p-4 transition hover:border-border-strong">
                      <div className="min-w-0">
                        <p className="text-xs uppercase tracking-wide text-fg-subtle">
                          {sale.code}
                        </p>
                        <p className="font-medium text-fg">{sale.event.title}</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-sm text-fg-muted">
                          Você recebe{" "}
                          <strong className="text-fg">
                            {formatBRL(sale.sellerPayoutCents)}
                          </strong>
                        </span>
                        <Badge tone={ORDER_STATUS_TONE[status]}>
                          {ORDER_STATUS_LABEL[status]}
                        </Badge>
                      </div>
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
