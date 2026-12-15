import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { formatDateShort } from "@/lib/format";

const saoPauloIsoFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function toSaoPauloIsoDate(date: Date): string {
  return saoPauloIsoFormatter.format(date);
}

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
 * Autocomplete rico de eventos oficiais publicados usado no formulário de anúncio:
 * - Por ID (`id="..."`): devolve o evento publicado correspondente com todos os metadados.
 * - Sem query (`q=""`): devolve os eventos "Em alta" (ordenados por demanda).
 * - Com `suggest=1`: busca aproximada por palavras para casar títulos extraídos por IA.
 * - Traz datas existentes, setores, categorias e preços praticados para o Termômetro ao vivo.
 */
export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const id = searchParams.get("id")?.trim() ?? "";
  const query = searchParams.get("q")?.trim() ?? "";
  const suggest = searchParams.get("suggest") === "1";

  const todayIso = toSaoPauloIsoDate(new Date());
  const startOfToday = new Date(`${todayIso}T00:00:00-03:00`);

  const words = query
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean)
    .slice(0, 6);

  const tokens = words.filter((t) => t.length >= 3).slice(0, 4);

  const where = id
    ? {
        id,
        status: "PUBLISHED",
        date: { gte: startOfToday },
      }
    : {
        status: "PUBLISHED",
        date: { gte: startOfToday },
        ...(query
          ? suggest && tokens.length > 0
            ? {
                OR: tokens.flatMap((token) => [
                  { title: { contains: token } },
                  { city: { contains: token } },
                  { venue: { is: { name: { contains: token } } } },
                ]),
              }
            : {
                AND: words.map((word) => ({
                  OR: [
                    { title: { contains: word } },
                    { city: { contains: word } },
                    { venue: { is: { name: { contains: word } } } },
                  ],
                })),
              }
          : {}),
      };

  const events = await prisma.event.findMany({
    where,
    orderBy: query || id
      ? { date: "asc" }
      : [{ interests: { _count: "desc" } }, { date: "asc" }],
    take: id ? 1 : 8,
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
      const primaryIso = toSaoPauloIsoDate(event.date);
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
