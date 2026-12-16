import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import {
  CalendarDays,
  Flame,
  MapPin,
  Store,
  Ticket,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { ai } from "@/lib/ai";
import { findBoxOfficeGuide } from "@/lib/box-offices";
import { TICKET_TYPES } from "@/lib/domain";
import { availableListingWhere } from "@/lib/queries";
import {
  daysUntil,
  formatBRL,
  formatDateLong,
  formatTime,
  publicName,
  relativeTime,
} from "@/lib/format";
import { Avatar, Badge, EmptyState, AiBadge } from "@/components/ui/primitives";
import { ButtonLink } from "@/components/ui/button";
import { TrendsChart, type TrendPoint } from "@/components/events/trends-chart";
import { ListingCard, type PublicListing } from "./listing-card";
import { CommentForm, PriceAlertForm } from "./forms";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "ingressos", label: "Ingressos" },
  { key: "comentarios", label: "Comentários" },
  { key: "tendencias", label: "Tendências" },
] as const;

const loadEvent = cache(async (slug: string) => {
  return prisma.event.findUnique({
    where: { slug },
    include: {
      venue: true,
      listings: {
        where: availableListingWhere,
        orderBy: [
          { priceCents: "asc" },
          { vaultEnabled: "desc" },
          { absorbsBuyerFee: "desc" },
        ],
        include: {
          seller: {
            select: {
              id: true,
              name: true,
              verified: true,
              _count: { select: { sales: { where: { status: "CONCLUIDO" } } } },
            },
          },
        },
      },
    },
  });
});

export async function generateMetadata(
  props: PageProps<"/eventos/[slug]">,
): Promise<Metadata> {
  const { slug } = await props.params;
  const event = await loadEvent(slug);
  if (!event) return { title: "Evento não encontrado" };
  return {
    title: event.title,
    description:
      event.description ??
      `Ingressos para ${event.title} em ${event.city}/${event.state} com pagamento protegido.`,
  };
}

/** Agrega oferta e demanda por dia nos últimos 14 dias. */
async function buildTrend(eventId: string): Promise<TrendPoint[]> {
  const since = new Date();
  since.setDate(since.getDate() - 13);
  since.setHours(0, 0, 0, 0);

  const [listings, interests] = await Promise.all([
    prisma.listing.findMany({
      where: { eventId, createdAt: { gte: since } },
      select: { createdAt: true },
    }),
    prisma.interest.findMany({
      where: { eventId, createdAt: { gte: since } },
      select: { createdAt: true },
    }),
  ]);

  const key = (date: Date) => date.toISOString().slice(0, 10);
  const supply = new Map<string, number>();
  const demand = new Map<string, number>();
  for (const item of listings) {
    supply.set(key(item.createdAt), (supply.get(key(item.createdAt)) ?? 0) + 1);
  }
  for (const item of interests) {
    demand.set(key(item.createdAt), (demand.get(key(item.createdAt)) ?? 0) + 1);
  }

  return Array.from({ length: 14 }, (_, index) => {
    const date = new Date(since);
    date.setDate(since.getDate() + index);
    const id = key(date);
    return {
      label: `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`,
      supply: supply.get(id) ?? 0,
      demand: demand.get(id) ?? 0,
    };
  });
}

export default async function EventPage(props: PageProps<"/eventos/[slug]">) {
  const { slug } = await props.params;
  const searchParams = await props.searchParams;
  const rawTab = Array.isArray(searchParams.aba)
    ? searchParams.aba[0]
    : searchParams.aba;
  const tab = TABS.some((item) => item.key === rawTab) ? rawTab! : "ingressos";
  const selectedType = Array.isArray(searchParams.tipo)
    ? searchParams.tipo[0]
    : searchParams.tipo;
  const selectedSector = Array.isArray(searchParams.setor)
    ? searchParams.setor[0]
    : searchParams.setor;

  const [event, user] = await Promise.all([loadEvent(slug), getCurrentUser()]);
  if (!event) notFound();

  const totalTickets = event.listings.reduce(
    (total, listing) => total + listing.quantity,
    0,
  );
  const marketPrices = event.listings.map((listing) => listing.priceCents);
  const daysUntilEvent = daysUntil(event.date);

  // Estimativa de preço justo por anúncio (heurística ou Claude, conforme a config).
  const listings: PublicListing[] = await Promise.all(
    event.listings.map(async (listing) => {
      const fair = await ai().estimateFairPrice({
        eventTitle: event.title,
        ticketType: listing.ticketType,
        daysUntilEvent,
        marketPricesCents: marketPrices,
        askingPriceCents: listing.priceCents,
      });
      let parsedDates: string[] = [];
      if (listing.eventDates) {
        try {
          const arr = JSON.parse(listing.eventDates);
          if (Array.isArray(arr)) parsedDates = arr;
        } catch {
          parsedDates = [];
        }
      }

      return {
        id: listing.id,
        sellerId: listing.seller.id,
        sellerVerified: listing.seller.verified,
        quantity: listing.quantity,
        priceCents: listing.priceCents,
        previousPriceCents: listing.previousPriceCents,
        originalPriceCents: listing.originalPriceCents,
        ticketType: listing.ticketType,
        sector: listing.sector,
        eventDates: parsedDates,
        acceptsOffers: listing.acceptsOffers,
        hasAutoAccept: listing.autoAcceptMinCents !== null,
        sellTogether: listing.sellTogether,
        absorbsBuyerFee: listing.absorbsBuyerFee,
        vaultEnabled: listing.vaultEnabled,
        deliveryMethod: listing.deliveryMethod,
        physicalCity: listing.physicalCity,
        physicalState: listing.physicalState,
        notes: listing.notes,
        sellerName: listing.seller.verified
          ? "Vendedor verificado"
          : "Vendedor Zayora",
        sellerSales: listing.seller._count.sales,
        fairPrice: marketPrices.length > 1
          ? { verdict: fair.verdict, explanation: fair.explanation }
          : null,
      };
    }),
  );

  const [comments, commentsCount, alert, trend, interestedCount, recentSale] =
    await Promise.all([
      tab === "comentarios"
        ? prisma.comment.findMany({
            where: { eventId: event.id },
            orderBy: { createdAt: "desc" },
            take: 50,
            include: { user: { select: { name: true } } },
          })
        : Promise.resolve([]),
      prisma.comment.count({ where: { eventId: event.id } }),
      user
        ? prisma.priceAlert.findUnique({
            where: { eventId_userId: { eventId: event.id, userId: user.id } },
          })
        : Promise.resolve(null),
      tab === "tendencias" ? buildTrend(event.id) : Promise.resolve([]),
      prisma.interest.count({ where: { eventId: event.id } }),
      tab === "ingressos"
        ? prisma.order.findFirst({
            where: {
              eventId: event.id,
              status: { in: ["EM_CUSTODIA", "ENTREGUE", "CONCLUIDO"] },
            },
            orderBy: { paidAt: "desc" },
            include: { buyer: { select: { name: true } } },
          })
        : Promise.resolve(null),
    ]);

  const boxOfficeGuide = findBoxOfficeGuide(event.boxOffice);
  const typeGroups = Array.from(
    listings.reduce((map, item) => {
      const current = map.get(item.ticketType);
      if (!current || item.priceCents < current.minPrice) {
        map.set(item.ticketType, {
          minPrice: item.priceCents,
          count: (current?.count ?? 0) + item.quantity,
        });
      } else {
        current.count += item.quantity;
      }
      return map;
    }, new Map<string, { minPrice: number; count: number }>()),
  );
  const sectors = Array.from(
    new Set(listings.map((item) => item.sector).filter(Boolean) as string[]),
  );

  const visibleListings = listings.filter((item) => {
    if (selectedType && item.ticketType !== selectedType) return false;
    if (selectedSector && item.sector !== selectedSector) return false;
    return true;
  });

  function tabHref(key: string) {
    return key === "ingressos"
      ? `/eventos/${slug}`
      : `/eventos/${slug}?aba=${key}`;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Cabeçalho */}
      <div className="overflow-hidden rounded-card border border-border bg-surface shadow-soft">
        <div className="relative aspect-[21/8] bg-surface-hover">
          {event.imageUrl ? (
            <Image
              src={event.imageUrl}
              alt=""
              fill
              priority
              unoptimized={event.imageUrl.startsWith("/api/")}
              sizes="(max-width: 1024px) 100vw, 1024px"
              className="object-cover"
            />
          ) : (
            <div className="gradient-brand h-full w-full opacity-60" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
            <h1 className="font-display text-2xl font-semibold text-white sm:text-4xl">
              {event.title}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 text-sm text-fg-muted sm:px-8">
          <span className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4" aria-hidden />
            {formatDateLong(event.date)} · {formatTime(event.date)}
          </span>
          {event.venue && (
            <Link
              href={`/locais/${event.venue.slug}`}
              className="flex items-center gap-2 transition hover:text-fg"
            >
              <MapPin className="h-4 w-4" aria-hidden />
              {event.venue.name}
            </Link>
          )}
          <Link
            href={`/eventos?cidade=${encodeURIComponent(event.city)}`}
            className="transition hover:text-fg"
          >
            {event.city}, {event.state}
          </Link>
          {event.boxOffice && (
            <span className="flex items-center gap-2">
              <Store className="h-4 w-4" aria-hidden />
              Bilheteria oficial:{" "}
              {boxOfficeGuide ? (
                <Link
                  href={`/bilheterias/${boxOfficeGuide.slug}`}
                  className="font-medium text-[color:var(--brand)] hover:underline"
                >
                  {event.boxOffice}
                </Link>
              ) : (
                event.boxOffice
              )}
            </span>
          )}
          {interestedCount > 0 && (
            <span className="flex items-center gap-1.5 text-[color:var(--brand)]">
              <Users className="h-4 w-4" aria-hidden />
              {interestedCount} procurando
            </span>
          )}
        </div>
      </div>

      {event.description && (
        <p className="mt-5 max-w-3xl text-sm text-fg-muted">{event.description}</p>
      )}

      {/* Abas */}
      <nav
        className="no-scrollbar mt-8 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border"
        aria-label="Seções do evento"
      >
        {TABS.map((item) => (
          <Link
            key={item.key}
            href={tabHref(item.key)}
            aria-current={tab === item.key ? "page" : undefined}
            className={cn(
              "shrink-0 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition sm:px-4",
              tab === item.key
                ? "border-[color:var(--brand)] text-fg"
                : "border-transparent text-fg-muted hover:text-fg",
            )}
          >
            {item.label}
            {item.key === "comentarios" && commentsCount > 0 && (
              <span className="ml-1.5 text-xs text-fg-subtle">
                {commentsCount}
              </span>
            )}
          </Link>
        ))}
      </nav>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {tab === "ingressos" && (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-sm text-fg-muted">
                  <Ticket className="h-4 w-4" aria-hidden />
                  <strong className="font-semibold text-fg">{totalTickets}</strong>
                  {totalTickets === 1 ? " ingresso disponível" : " ingressos disponíveis"}
                </p>
                <ButtonLink
                  href={`/anunciar?evento=${event.slug}`}
                  variant="secondary"
                  size="sm"
                >
                  Vender meu ingresso
                </ButtonLink>
              </div>

              <p className="mb-4 text-xs text-fg-subtle">
                Plataforma independente de revenda entre pessoas físicas — não
                somos a bilheteria oficial do evento. Os preços são definidos
                livremente pelos vendedores, com pagamento protegido em custódia.
              </p>

              {recentSale && recentSale.paidAt && (
                <p className="mb-4 flex items-center gap-2 rounded-xl border border-border bg-bg-elevated px-3.5 py-2 text-xs text-fg-muted">
                  <Flame
                    className="h-3.5 w-3.5 shrink-0 text-[color:var(--brand)]"
                    aria-hidden
                  />
                  <span>
                    <strong className="text-fg">
                      Comprador protegido
                    </strong>{" "}
                    comprou {recentSale.quantity} ingresso(s){" "}
                    {relativeTime(recentSale.paidAt)}
                  </span>
                </p>
              )}

              {(typeGroups.length > 1 || sectors.length > 1) && (
                <div className="mb-5 flex flex-wrap gap-2">
                  <Link
                    href={`/eventos/${slug}`}
                    className={cn(
                      "rounded-pill border px-3 py-1 text-xs font-medium transition",
                      !selectedType && !selectedSector
                        ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] text-fg"
                        : "border-border text-fg-muted hover:text-fg",
                    )}
                  >
                    Todos ({totalTickets})
                  </Link>
                  {typeGroups.map(([typeKey, info]) => {
                    const label =
                      TICKET_TYPES.find((t) => t.value === typeKey)?.label ??
                      typeKey;
                    const active = selectedType === typeKey;
                    return (
                      <Link
                        key={typeKey}
                        href={
                          active
                            ? `/eventos/${slug}`
                            : `/eventos/${slug}?tipo=${encodeURIComponent(typeKey)}`
                        }
                        className={cn(
                          "rounded-pill border px-3 py-1 text-xs font-medium transition",
                          active
                            ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] text-fg"
                            : "border-border text-fg-muted hover:text-fg",
                        )}
                      >
                        {label} · {formatBRL(info.minPrice)}
                      </Link>
                    );
                  })}
                  {sectors.map((sec) => {
                    const active = selectedSector === sec;
                    return (
                      <Link
                        key={sec}
                        href={
                          active
                            ? `/eventos/${slug}`
                            : `/eventos/${slug}?setor=${encodeURIComponent(sec)}`
                        }
                        className={cn(
                          "rounded-pill border px-3 py-1 text-xs font-medium transition",
                          active
                            ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] text-fg"
                            : "border-border text-fg-muted hover:text-fg",
                        )}
                      >
                        {sec}
                      </Link>
                    );
                  })}
                </div>
              )}

              {visibleListings.length ? (
                <ul className="space-y-4">
                  {visibleListings.map((listing) => (
                    <ListingCard
                      key={listing.id}
                      listing={listing}
                      slug={slug}
                      isOwn={listing.sellerId === user?.id}
                    />
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon={<Ticket className="h-8 w-8" />}
                  title="Nenhum ingresso à venda ainda"
                  description="Crie um alerta para ser avisado assim que alguém anunciar, ou anuncie o seu."
                  action={
                    <ButtonLink href={`/anunciar?evento=${event.slug}`}>
                      Anunciar ingresso
                    </ButtonLink>
                  }
                />
              )}
            </>
          )}

          {tab === "comentarios" && (
            <div className="space-y-6">
              {user ? (
                <CommentForm slug={slug} />
              ) : (
                <p className="rounded-card border border-dashed border-border px-4 py-5 text-center text-sm text-fg-muted">
                  <Link href="/entrar" className="text-[color:var(--brand)]">
                    Entre na sua conta
                  </Link>{" "}
                  para comentar neste evento.
                </p>
              )}

              {comments.length ? (
                <ul className="space-y-4">
                  {comments.map((comment) => (
                    <li key={comment.id} className="flex gap-3">
                      <Avatar name={comment.user.name} size={32} />
                      <div className="min-w-0 flex-1 rounded-card border border-border bg-surface px-4 py-3">
                        <p className="text-sm font-medium text-fg">
                          {publicName(comment.user.name)}
                          <span className="ml-2 text-xs font-normal text-fg-subtle">
                            {relativeTime(comment.createdAt)}
                          </span>
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-fg-muted">
                          {comment.body}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  title="Nenhum comentário ainda"
                  description="Seja a primeira pessoa a comentar sobre este evento."
                />
              )}
            </div>
          )}

          {tab === "tendencias" && (
            <div className="rounded-card border border-border bg-surface p-5 sm:p-6">
              <TrendsChart points={trend} />
              <p className="mt-6 text-xs text-fg-subtle">
                Novos anúncios e interesses de compra por dia nos últimos 14 dias.
              </p>
            </div>
          )}
        </div>

        <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
          {totalTickets > 0 && (
            <div className="rounded-card border border-border bg-surface p-5">
              <p className="text-xs text-fg-subtle">A partir de</p>
              <p className="font-display text-3xl font-semibold text-fg">
                {formatBRL(Math.min(...marketPrices))}
              </p>
              <p className="mt-1 text-xs text-fg-muted">
                {totalTickets} ingresso(s) de {event.listings.length} vendedor(es)
              </p>
              <Badge tone="success" className="mt-3">
                Pagamento em custódia
              </Badge>
            </div>
          )}

          {user ? (
            <PriceAlertForm
              slug={slug}
              current={
                alert
                  ? { maxPriceCents: alert.maxPriceCents, quantity: alert.quantity }
                  : null
              }
            />
          ) : (
            <div className="rounded-card border border-border bg-surface p-5">
              <p className="font-medium text-fg">Alerta de ingressos</p>
              <p className="mt-1 text-sm text-fg-muted">
                Crie uma conta para ser avisado quando um ingresso aparecer no
                preço que você quer.
              </p>
              <ButtonLink
                href={`/cadastro`}
                variant="secondary"
                className="mt-4 w-full"
              >
                Criar conta grátis
              </ButtonLink>
            </div>
          )}

          <div className="rounded-card border border-border bg-surface p-5">
            <AiBadge />
            <p className="mt-3 text-sm text-fg-muted">
              Os selos de preço justo comparam cada anúncio com a mediana do
              evento e a proximidade da data. É uma estimativa, não uma garantia.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
