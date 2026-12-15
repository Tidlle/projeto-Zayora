import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatDateShort } from "@/lib/format";
import { AnnounceTabs } from "./announce-form";
import type { EventOption } from "./event-picker";

export const metadata: Metadata = {
  title: "Anunciar ingresso",
  description:
    "Venda seu ingresso com pagamento garantido pela plataforma ou crie um alerta de compra.",
};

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

export default async function AnnouncePage(props: PageProps<"/anunciar">) {
  const user = await requireUser("/entrar?next=/anunciar");

  const { evento } = await props.searchParams;
  const slug = typeof evento === "string" ? evento : undefined;

  let initialEvent: EventOption | null = null;
  if (slug) {
    const todayIso = toSaoPauloIsoDate(new Date());
    const startOfToday = new Date(`${todayIso}T00:00:00-03:00`);

    const event = await prisma.event.findFirst({
      where: {
        slug,
        status: "PUBLISHED",
        date: { gte: startOfToday },
      },
      select: {
        id: true,
        slug: true,
        title: true,
        status: true,
        date: true,
        extraDates: true,
        city: true,
        state: true,
        boxOffice: true,
        venue: { select: { name: true } },
        listings: {
          where: { status: { in: ["APPROVED", "SOLD"] } },
          select: { sector: true, ticketType: true, priceCents: true },
        },
      },
    });
    if (event && event.status === "PUBLISHED") {
      const primaryIso = toSaoPauloIsoDate(event.date);
      const dates = Array.from(
        new Set([primaryIso, ...parseJsonDates(event.extraDates)]),
      ).sort();
      const existingSectors = Array.from(
        new Set(
          event.listings
            .map((l) => l.sector?.trim())
            .filter((s): s is string => Boolean(s)),
        ),
      );

      initialEvent = {
        id: event.id,
        slug: event.slug,
        title: event.title,
        city: event.city,
        state: event.state,
        boxOffice: event.boxOffice,
        venueName: event.venue?.name ?? null,
        subtitle: `${formatDateShort(event.date)} · ${event.venue ? `${event.venue.name}, ` : ""}${event.city}/${event.state}`,
        dates,
        sectors: existingSectors.length
          ? existingSectors
          : ["Pista", "Pista Premium", "VIP", "Camarote"],
        categories: Array.from(
          new Set([
            "INTEIRA",
            "MEIA",
            "SOLIDARIA",
            ...event.listings.map((l) => l.ticketType),
          ]),
        ),
        marketPrices: event.listings.map((l) => ({
          sector: l.sector,
          ticketType: l.ticketType,
          priceCents: l.priceCents,
        })),
      };
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-fg sm:text-4xl">
        Anuncie seu <span className="text-gradient-brand">ingresso</span>
      </h1>
      <p className="mt-2 flex items-center gap-2 text-sm text-fg-muted">
        <ShieldCheck className="h-4 w-4 text-[color:var(--success)]" aria-hidden />
        Venda com segurança — pagamento garantido pela plataforma.
      </p>

      <div className="mt-8">
        <AnnounceTabs
          initialEvent={initialEvent}
          sellerVerified={user.verified}
          defaultDocument={user.document}
          defaultPhone={user.phone}
        />
      </div>
    </div>
  );
}
