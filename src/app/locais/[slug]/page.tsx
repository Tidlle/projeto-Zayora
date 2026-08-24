import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { toEventCard, availableListingWhere } from "@/lib/queries";
import { EventCard } from "@/components/events/event-card";
import { EmptyState, SectionTitle } from "@/components/ui/primitives";

export async function generateMetadata(
  props: PageProps<"/locais/[slug]">,
): Promise<Metadata> {
  const { slug } = await props.params;
  const venue = await prisma.venue.findUnique({ where: { slug } });
  if (!venue) return { title: "Local não encontrado" };
  return {
    title: venue.name,
    description: `Próximos eventos em ${venue.name}, ${venue.city}/${venue.state}.`,
  };
}

export default async function VenuePage(props: PageProps<"/locais/[slug]">) {
  const { slug } = await props.params;

  const venue = await prisma.venue.findUnique({
    where: { slug },
    include: {
      events: {
        where: { status: "PUBLISHED", date: { gte: new Date() } },
        orderBy: { date: "asc" },
        select: {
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
        },
      },
    },
  });

  if (!venue) notFound();

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <SectionTitle
        title={venue.name}
        description={
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4" aria-hidden />
            {venue.address ? `${venue.address} · ` : ""}
            {venue.city}, {venue.state}
          </span>
        }
      />

      {venue.events.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {venue.events.map((event) => (
            <EventCard key={event.slug} event={toEventCard(event)} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="Nenhum evento agendado"
          description={`Ainda não há eventos futuros cadastrados em ${venue.name}.`}
        />
      )}
    </div>
  );
}
