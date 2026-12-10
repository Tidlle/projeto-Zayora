import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { formatDateShort } from "@/lib/format";

function parseJsonDates(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((d): d is string => typeof d === "string")
      : [];
  } catch {
    return [];
  }
}

/**
 * Autocomplete rico de eventos usado no formulário de anúncio:
 * - Sem query (`q=""`): devolve os eventos "Em alta" (ordenados por demanda).
 * - Com `suggest=1`: busca aproximada por palavras para o aviso "IA · Você quis dizer?" ao criar novo evento.
 * - Traz datas existentes, setores, categorias e preços praticados para o Termômetro ao vivo.
 */
export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const query = searchParams.get("q")?.trim() ?? "";
  const suggest = searchParams.get("suggest") === "1";

  const tokens = query
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3)
    .slice(0, 4);

  const where = {
    status: "PUBLISHED",
    date: { gte: new Date() },
    ...(query
      ? suggest && tokens.length > 0
        ? {
            OR: tokens.flatMap((token) => [
              { title: { contains: token } },
              { venue: { is: { name: { contains: token } } } },
            ]),
          }
        : {
            OR: [
              { title: { contains: query } },
              { city: { contains: query } },
              { venue: { is: { name: { contains: query } } } },
            ],
          }
      : {}),
  };

  const events = await prisma.event.findMany({
    where,
    orderBy: query
      ? { date: "asc" }
      : [{ interests: { _count: "desc" } }, { date: "asc" }],
    take: 8,
    select: {
      id: true,
      slug: true,
      title: true,
      date: true,
      extraDates: true,
      city: true,
      state: true,
      boxOffice: true,
      venue: { select: { name: true } },
      listings: {
        where: { status: { in: ["APPROVED", "SOLD"] } },
        select: {
          sector: true,
          ticketType: true,
          priceCents: true,
          deliveryMethod: true,
        },
      },
    },
  });

  return NextResponse.json(
    events.map((event) => {
      const primaryIso = event.date.toISOString().slice(0, 10);
      const allDates = Array.from(
        new Set([primaryIso, ...parseJsonDates(event.extraDates)]),
      ).sort();

      const existingSectors = Array.from(
        new Set(
          event.listings
            .map((l) => l.sector?.trim())
            .filter((s): s is string => Boolean(s)),
        ),
      );
      const sectors = existingSectors.length
        ? existingSectors
        : ["Pista", "Pista Premium", "VIP", "Camarote"];

      const existingCategories = Array.from(
        new Set([
          "INTEIRA",
          "MEIA",
          "SOLIDARIA",
          ...event.listings.map((l) => l.ticketType),
        ]),
      );

      return {
        id: event.id,
        slug: event.slug,
        title: event.title,
        city: event.city,
        state: event.state,
        boxOffice: event.boxOffice,
        venueName: event.venue?.name ?? null,
        subtitle: `${formatDateShort(event.date)} · ${event.venue ? `${event.venue.name}, ` : ""}${event.city}/${event.state}`,
        dates: allDates,
        sectors,
        categories: existingCategories,
        marketPrices: event.listings.map((l) => ({
          sector: l.sector,
          ticketType: l.ticketType,
          priceCents: l.priceCents,
        })),
      };
    }),
  );
}
