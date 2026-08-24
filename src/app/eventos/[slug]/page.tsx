import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, MapPin, Store, Ticket } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { ai } from "@/lib/ai";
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

async function loadEvent(slug: string) {
  return prisma.event.findUnique({
    where: { slug },
    include: {
      venue: true,
      listings: {
        where: availableListingWhere,
        orderBy: { priceCents: "asc" },
        include: {
          seller: {
            select: {
              id: true,
              name: true,
              _count: { select: { sales: { where: { status: "CONCLUIDO" } } } },
            },
          },
        },
      },
    },
  });
}

export async function generateMetadata(
  props: PageProps<"/eventos/[slug]">,
): Promise<Metadata> {
  const { slug } = await props.params;
  const event = await prisma.event.findUnique({
    where: { slug },
    select: { title: true, description: true, city: true, state: true },
  });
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
      return {
        id: listing.id,
        quantity: listing.quantity,
        priceCents: listing.priceCents,
        ticketType: listing.ticketType,
        sector: listing.sector,
        acceptsOffers: listing.acceptsOffers,
        deliveryMethod: listing.deliveryMethod,
        notes: listing.notes,
        sellerName: publicName(listing.seller.name),
        sellerSales: listing.seller._count.sales,
        fairPrice: marketPrices.length > 1
          ? { verdict: fair.verdict, explanation: fair.explanation }
          : null,
      };
    }),
  );

  const [comments, alert, trend] = await Promise.all([
    prisma.comment.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { user: { select: { name: true } } },
    }),
    user
      ? prisma.priceAlert.findUnique({
          where: { eventId_userId: { eventId: event.id, userId: user.id } },
        })
      : null,
    buildTrend(event.id),
  ]);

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
              Bilheteria oficial: {event.boxOffice}
            </span>
          )}
        </div>
      </div>

      {event.description && (
        <p className="mt-5 max-w-3xl text-sm text-fg-muted">{event.description}</p>
      )}

      {/* Abas */}
      <nav className="mt-8 flex gap-1 border-b border-border" aria-label="Seções do evento">
        {TABS.map((item) => (
          <Link
            key={item.key}
            href={tabHref(item.key)}
            aria-current={tab === item.key ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition",
              tab === item.key
                ? "border-[color:var(--brand)] text-fg"
                : "border-transparent text-fg-muted hover:text-fg",
            )}
          >
            {item.label}
            {item.key === "comentarios" && comments.length > 0 && (
              <span className="ml-1.5 text-xs text-fg-subtle">
                {comments.length}
              </span>
            )}
          </Link>
        ))}
      </nav>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
        <div>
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

              {listings.length ? (
                <ul className="space-y-4">
                  {listings.map((listing) => (
                    <ListingCard
                      key={listing.id}
                      listing={listing}
                      slug={slug}
                      isOwn={
                        event.listings.find((item) => item.id === listing.id)
                          ?.sellerId === user?.id
                      }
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

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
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
