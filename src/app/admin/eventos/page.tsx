import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Search } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatDateShort } from "@/lib/format";
import { EmptyState, Input } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  DEFAULT_EVENT_SECTORS,
  DEFAULT_TICKET_CATEGORIES,
  parseEventStringList,
} from "@/lib/domain";
import {
  AdminEventCard,
  CreateEventPanel,
  type AdminEventItem,
} from "./event-manager";

export const metadata: Metadata = {
  title: "Catálogo oficial de eventos",
};

const brIsoDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function formatExtraDates(raw: string | null): string {
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.join(", ") : "";
  } catch {
    return "";
  }
}

export default async function AdminEventsPage(
  props: PageProps<"/admin/eventos">,
) {
  const sp = await props.searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const filtro = typeof sp.filtro === "string" ? sp.filtro : "todos";

  const where = {
    ...(q
      ? {
          OR: [
            { title: { contains: q } },
            { city: { contains: q } },
            { boxOffice: { contains: q } },
          ],
        }
      : {}),
    ...(filtro === "pendentes"
      ? { pendingImageUrl: { not: null } }
      : filtro === "sem-capa"
        ? { imageUrl: null }
        : filtro === "arquivados"
          ? { status: "ARCHIVED" }
          : {}),
  };

  const [events, pendingCount, noCoverCount] = await Promise.all([
    prisma.event.findMany({
      where,
      orderBy: [{ date: "asc" }],
      include: {
        venue: { select: { name: true } },
        _count: {
          select: {
            listings: { where: { status: "APPROVED" } },
          },
        },
      },
    }),
    prisma.event.count({ where: { pendingImageUrl: { not: null } } }),
    prisma.event.count({ where: { imageUrl: null } }),
  ]);

  const serialized: AdminEventItem[] = events.map((ev) => ({
    id: ev.id,
    slug: ev.slug,
    title: ev.title,
    description: ev.description,
    dateIso: brIsoDateFormatter.format(ev.date),
    dateLabel: formatDateShort(ev.date),
    extraDatesText: formatExtraDates(ev.extraDates),
    sectors: parseEventStringList(ev.sectors, DEFAULT_EVENT_SECTORS),
    ticketCategories: parseEventStringList(
      ev.ticketCategories,
      DEFAULT_TICKET_CATEGORIES.map((c) => c.value),
    ),
    category: ev.category,
    imageUrl: ev.imageUrl,
    pendingImageUrl: ev.pendingImageUrl,
    officialUrl: ev.officialUrl,
    boxOffice: ev.boxOffice,
    city: ev.city,
    state: ev.state,
    venueName: ev.venue?.name ?? null,
    status: ev.status,
    activeListingsCount: ev._count.listings,
  }));

  const filters = [
    { key: "todos", label: "Todos" },
    ...(pendingCount > 0
      ? [
          {
            key: "pendentes",
            label: `Capas pendentes (${pendingCount})`,
          },
        ]
      : []),
    {
      key: "sem-capa",
      label: `Sem capa (${noCoverCount})`,
    },
    { key: "arquivados", label: "Arquivados" },
  ];

  return (
    <div className="space-y-6">
      <CreateEventPanel />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {filters.map((item) => {
            const active = filtro === item.key;
            const params = new URLSearchParams();
            if (q) params.set("q", q);
            if (item.key !== "todos") params.set("filtro", item.key);
            const href = `/admin/eventos${params.size ? `?${params}` : ""}`;
            return (
              <Link
                key={item.key}
                href={href}
                className={cn(
                  "rounded-pill border px-3 py-1.5 text-xs font-medium transition",
                  active
                    ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-fg"
                    : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        <form action="/admin/eventos" className="flex gap-2">
          {filtro !== "todos" && (
            <input type="hidden" name="filtro" value={filtro} />
          )}
          <div className="relative flex-1 sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle"
              aria-hidden
            />
            <Input
              name="q"
              defaultValue={q}
              placeholder="Buscar evento ou cidade..."
              className="h-9 pl-8 text-xs"
            />
          </div>
          <Button type="submit" variant="secondary" size="sm">
            Filtrar
          </Button>
        </form>
      </div>

      {serialized.length ? (
        <ul className="space-y-3">
          {serialized.map((ev) => (
            <AdminEventCard key={ev.id} event={ev} />
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<CalendarDays className="h-8 w-8" />}
          title="Nenhum evento encontrado neste filtro"
          description="Cole o link da bilheteria no painel “Cadastrar evento pelo link da bilheteria oficial” acima para importar os dados e liberar anúncios."
        />
      )}
    </div>
  );
}
