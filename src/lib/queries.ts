import "server-only";

import { prisma } from "@/lib/prisma";
import type { EventCardData } from "@/components/events/event-card";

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

export async function getCities() {
  const rows = await prisma.event.findMany({
    where: { status: "PUBLISHED", date: { gte: new Date() } },
    select: { city: true, state: true },
    distinct: ["city"],
    orderBy: { city: "asc" },
  });
  return rows;
}
