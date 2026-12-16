import "server-only";

import { revalidateTag, unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import type { EventCardData } from "@/components/events/event-card";

export const CATALOG_CACHE_TAG = "zayora-catalog";

export function revalidateCatalog() {
  try {
    revalidateTag(CATALOG_CACHE_TAG, "max");
  } catch {
    // Silencioso quando chamado fora de um contexto HTTP do Next.js (ex.: CLI).
  }
}

/** Só anúncios aprovados e ainda disponíveis aparecem no site público. */
export const availableListingWhere = { status: "APPROVED" as const };

const eventCardSelect = {
  slug: true,
  title: true,
  date: true,
  city: true,
  state: true,
  imageUrl: true,
  venue: { select: { name: true } },
  listings: {
    where: availableListingWhere,
    select: { priceCents: true, quantity: true },
  },
} as const;

type EventWithListings = {
  slug: string;
  title: string;
  date: Date;
  city: string;
  state: string;
  imageUrl: string | null;
  venue: { name: string } | null;
  listings: { priceCents: number; quantity: number }[];
};

export function toEventCard(event: EventWithListings): EventCardData {
  const quantity = event.listings.reduce(
    (total, listing) => total + listing.quantity,
    0,
  );
  const prices = event.listings.map((listing) => listing.priceCents);

  return {
    slug: event.slug,
    title: event.title,
    date: event.date,
    city: event.city,
    state: event.state,
    venueName: event.venue?.name ?? null,
    imageUrl: event.imageUrl,
    listingCount: quantity,
    minPriceCents: prices.length ? Math.min(...prices) : null,
  };
}

export async function getUpcomingEvents(take = 8): Promise<EventCardData[]> {
  const events = await prisma.event.findMany({
    where: { status: "PUBLISHED", date: { gte: new Date() } },
    orderBy: { date: "asc" },
    take,
    select: eventCardSelect,
  });
  return events.map(toEventCard);
}

export type EventFilters = {
  query?: string;
  city?: string;
  state?: string;
  category?: string;
  maxPriceCents?: number;
  from?: Date;
  to?: Date;
  sort?: "relevancia" | "data" | "preco" | "recentes";
  page?: number;
  perPage?: number;
};

export async function searchEvents(filters: EventFilters) {
  const perPage = filters.perPage ?? 12;
  const page = Math.max(1, filters.page ?? 1);

  const where = {
    status: "PUBLISHED",
    date: {
      gte: filters.from ?? new Date(),
      ...(filters.to ? { lte: filters.to } : {}),
    },
    ...(filters.city ? { city: filters.city } : {}),
    ...(filters.state ? { state: filters.state } : {}),
    ...(filters.category ? { category: filters.category } : {}),
    ...(filters.query
      ? {
          OR: [
            { title: { contains: filters.query } },
            { description: { contains: filters.query } },
            { city: { contains: filters.query } },
            { venue: { is: { name: { contains: filters.query } } } },
          ],
        }
      : {}),
  };

  const events = await prisma.event.findMany({
    where,
    orderBy:
      filters.sort === "recentes"
        ? { createdAt: "desc" }
        : { date: "asc" },
    select: eventCardSelect,
  });

  let cards = events.map(toEventCard);

  if (filters.maxPriceCents) {
    cards = cards.filter(
      (card) =>
        card.minPriceCents !== null &&
        card.minPriceCents <= filters.maxPriceCents!,
    );
  }

  if (filters.sort === "preco") {
    cards.sort(
      (a, b) => (a.minPriceCents ?? Infinity) - (b.minPriceCents ?? Infinity),
    );
  } else if (filters.sort === "relevancia") {
    // Relevância = mais oferta disponível primeiro, empate pela data mais próxima.
    cards.sort(
      (a, b) =>
        b.listingCount - a.listingCount || a.date.getTime() - b.date.getTime(),
    );
  }

  const total = cards.length;
  return {
    total,
    page,
    perPage,
    pageCount: Math.max(1, Math.ceil(total / perPage)),
    events: cards.slice((page - 1) * perPage, page * perPage),
  };
}

const fetchCitiesCached = unstable_cache(
  async () => {
    return prisma.event.findMany({
      where: { status: "PUBLISHED", date: { gte: new Date() } },
      select: { city: true, state: true },
      distinct: ["city"],
      orderBy: { city: "asc" },
    });
  },
  ["zayora-cities-v1"],
  { revalidate: 60, tags: [CATALOG_CACHE_TAG] },
);

export async function getCities() {
  return fetchCitiesCached();
}

export type HomeDealItem = {
  id: string;
  priceCents: number;
  previousPriceCents: number | null;
  originalPriceCents: number | null;
  absorbsBuyerFee: boolean;
  sector: string | null;
  ticketType: string;
  quantity: number;
  event: {
    slug: string;
    title: string;
    dateIso: string;
    city: string;
    state: string;
  };
  seller: {
    name: string;
    verified: boolean;
  };
};

const fetchHomeCatalogRaw = unstable_cache(
  async () => {
    const now = new Date();
    const [upcoming, catalogMeta, rawDeals] = await Promise.all([
      prisma.event.findMany({
        where: { status: "PUBLISHED", date: { gte: now } },
        orderBy: { date: "asc" },
        take: 8,
        select: eventCardSelect,
      }),
      prisma.event.findMany({
        where: { status: "PUBLISHED", date: { gte: now } },
        select: { category: true, city: true, state: true },
      }),
      prisma.listing.findMany({
        where: {
          status: "APPROVED",
          quantity: { gt: 0 },
          event: { status: "PUBLISHED", date: { gte: now } },
        },
        orderBy: [{ absorbsBuyerFee: "desc" }, { priceCents: "asc" }],
        take: 24,
        select: {
          id: true,
          priceCents: true,
          previousPriceCents: true,
          originalPriceCents: true,
          absorbsBuyerFee: true,
          sector: true,
          ticketType: true,
          quantity: true,
          event: {
            select: {
              slug: true,
              title: true,
              date: true,
              city: true,
              state: true,
            },
          },
          seller: { select: { name: true, verified: true } },
        },
      }),
    ]);

    const categoryCounts: Record<string, number> = {};
    const cityCounts = new Map<
      string,
      { city: string; state: string; count: number }
    >();

    for (const ev of catalogMeta) {
      categoryCounts[ev.category] = (categoryCounts[ev.category] ?? 0) + 1;
      const key = `${ev.city}|${ev.state}`;
      const prev = cityCounts.get(key);
      if (prev) prev.count += 1;
      else cityCounts.set(key, { city: ev.city, state: ev.state, count: 1 });
    }

    const trendingCities = Array.from(cityCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const dealListings: HomeDealItem[] = rawDeals
      .filter(
        (item) =>
          item.absorbsBuyerFee ||
          (item.previousPriceCents !== null &&
            item.previousPriceCents > item.priceCents) ||
          (item.originalPriceCents !== null &&
            item.originalPriceCents > item.priceCents),
      )
      .slice(0, 4)
      .map((item) => ({
        id: item.id,
        priceCents: item.priceCents,
        previousPriceCents: item.previousPriceCents,
        originalPriceCents: item.originalPriceCents,
        absorbsBuyerFee: item.absorbsBuyerFee,
        sector: item.sector,
        ticketType: item.ticketType,
        quantity: item.quantity,
        event: {
          slug: item.event.slug,
          title: item.event.title,
          dateIso: item.event.date.toISOString(),
          city: item.event.city,
          state: item.event.state,
        },
        seller: {
          name: item.seller.verified ? "Vendedor verificado" : "Vendedor Zayora",
          verified: item.seller.verified,
        },
      }));

    return {
      events: upcoming.map((ev) => {
        const card = toEventCard(ev);
        return { ...card, dateIso: card.date.toISOString() };
      }),
      categoryCounts,
      trendingCities,
      dealListings,
    };
  },
  ["zayora-home-catalog-v1"],
  { revalidate: 45, tags: [CATALOG_CACHE_TAG] },
);

export async function getHomePageCatalog() {
  const raw = await fetchHomeCatalogRaw();
  return {
    events: raw.events.map(
      (ev): EventCardData => ({
        slug: ev.slug,
        title: ev.title,
        date: new Date(ev.dateIso),
        city: ev.city,
        state: ev.state,
        venueName: ev.venueName,
        imageUrl: ev.imageUrl,
        listingCount: ev.listingCount,
        minPriceCents: ev.minPriceCents,
      }),
    ),
    categoryCounts: raw.categoryCounts,
    trendingCities: raw.trendingCities,
    dealListings: raw.dealListings,
  };
}
