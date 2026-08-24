import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarSearch } from "lucide-react";
import { ai } from "@/lib/ai";
import { getCities, searchEvents, type EventFilters } from "@/lib/queries";
import { EventCard } from "@/components/events/event-card";
import { EventFilters as FiltersPanel } from "./filters";
import { AiBadge, EmptyState } from "@/components/ui/primitives";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Eventos",
  description:
    "Encontre ingressos para shows, festivais e festas com pagamento protegido.",
};

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export default async function EventsPage(props: PageProps<"/eventos">) {
  const searchParams = await props.searchParams;

  const query = first(searchParams.q)?.trim() || undefined;
  const smart = first(searchParams.ia) === "1";

  const filters: EventFilters = {
    query,
    city: first(searchParams.cidade) || undefined,
    state: first(searchParams.estado) || undefined,
    category: first(searchParams.categoria) || undefined,
    sort: (first(searchParams.ordem) as EventFilters["sort"]) ?? "relevancia",
    page: Number(first(searchParams.pagina) ?? 1) || 1,
  };

  // Com a busca inteligente ligada, a IA traduz o texto livre em filtros.
  let aiExplanation: string | null = null;
  if (smart && query) {
    const intent = await ai().parseSearch(query);
    aiExplanation = intent.explanation;
    filters.query = intent.query ?? undefined;
    filters.city = filters.city ?? intent.city ?? undefined;
    filters.state = filters.state ?? intent.state ?? undefined;
    filters.category = filters.category ?? intent.category ?? undefined;
    filters.maxPriceCents = intent.maxPriceCents ?? undefined;
    if (intent.from) filters.from = new Date(intent.from);
    if (intent.to) filters.to = new Date(intent.to);
  }

  const [result, cities] = await Promise.all([
    searchEvents(filters),
    getCities(),
  ]);

  function pageHref(page: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      const single = first(value);
      if (single && key !== "pagina") params.set(key, single);
    }
    if (page > 1) params.set("pagina", String(page));
    return `/eventos${params.size ? `?${params}` : ""}`;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <header className="mb-8">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-fg sm:text-4xl">
          {query ? `Resultados para “${query}”` : "Eventos"}
        </h1>
        {aiExplanation && (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-fg-muted">
            <AiBadge />
            {aiExplanation}
          </p>
        )}
      </header>

      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Suspense fallback={null}>
            <FiltersPanel cities={cities} />
          </Suspense>
        </aside>

        <div>
          <p className="mb-5 text-sm text-fg-muted">
            <strong className="font-semibold text-fg">{result.total}</strong>{" "}
            {result.total === 1 ? "evento encontrado" : "eventos encontrados"}
          </p>

          {result.events.length ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {result.events.map((event) => (
                <EventCard key={event.slug} event={event} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<CalendarSearch className="h-8 w-8" />}
              title="Nenhum evento encontrado"
              description="Ajuste os filtros ou cadastre o evento você mesmo ao anunciar um ingresso."
              action={
                <ButtonLink href="/anunciar">Anunciar ingresso</ButtonLink>
              }
            />
          )}

          {result.pageCount > 1 && (
            <nav
              aria-label="Paginação"
              className="mt-10 flex justify-center gap-2"
            >
              {Array.from({ length: result.pageCount }, (_, index) => index + 1).map(
                (page) => (
                  <Link
                    key={page}
                    href={pageHref(page)}
                    aria-current={page === result.page ? "page" : undefined}
                    className={cn(
                      "inline-flex h-9 min-w-9 items-center justify-center rounded-pill px-3 text-sm transition",
                      page === result.page
                        ? "gradient-brand font-semibold text-white"
                        : "border border-border text-fg-muted hover:bg-surface-hover hover:text-fg",
                    )}
                  >
                    {page}
                  </Link>
                ),
              )}
            </nav>
          )}

          <div className="mt-12 rounded-card border border-dashed border-border bg-bg-elevated px-6 py-8 text-center">
            <p className="font-medium text-fg">Não encontrou seu evento?</p>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-fg-muted">
              Você pode cadastrar o evento no momento de criar o anúncio.
            </p>
            <ButtonLink href="/anunciar" className="mt-5">
              Anunciar ingresso
            </ButtonLink>
          </div>
        </div>
      </div>
    </div>
  );
}
