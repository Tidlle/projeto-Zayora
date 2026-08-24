import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { formatDateShort } from "@/lib/format";

/** Autocomplete de eventos usado no formulário de anúncio. */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";

  const events = await prisma.event.findMany({
    where: {
      status: "PUBLISHED",
      date: { gte: new Date() },
      ...(query
        ? {
            OR: [
              { title: { contains: query } },
              { city: { contains: query } },
              { venue: { is: { name: { contains: query } } } },
            ],
          }
        : {}),
    },
    orderBy: { date: "asc" },
    take: 8,
    select: {
      id: true,
      slug: true,
      title: true,
      date: true,
      city: true,
      state: true,
      venue: { select: { name: true } },
    },
  });

  return NextResponse.json(
    events.map((event) => ({
      id: event.id,
      slug: event.slug,
      title: event.title,
      subtitle: `${formatDateShort(event.date)} · ${event.venue ? `${event.venue.name}, ` : ""}${event.city}/${event.state}`,
    })),
  );
}
