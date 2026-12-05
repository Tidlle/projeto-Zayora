import Image from "next/image";
import { MapPin, Ticket } from "lucide-react";
import { Badge } from "@/components/ui/primitives";
import { SpotlightLink } from "@/components/ui/interactive";
import { formatBRL, formatDateShort, proximityLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

export type EventCardData = {
  slug: string;
  title: string;
  date: Date;
  city: string;
  state: string;
  venueName?: string | null;
  imageUrl?: string | null;
  listingCount: number;
  minPriceCents: number | null;
};

export function EventCard({
  event,
  className,
}: {
  event: EventCardData;
  className?: string;
}) {
  const proximity = proximityLabel(event.date);
  const hasTickets = event.listingCount > 0 && event.minPriceCents !== null;

  return (
    <SpotlightLink
      href={`/eventos/${event.slug}`}
      className={cn(
        "group flex flex-col overflow-hidden rounded-card border border-border bg-surface shadow-soft transition duration-300 hover:-translate-y-1 hover:border-border-strong",
        className,
      )}
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-surface-hover">
        {event.imageUrl ? (
          <Image
            src={event.imageUrl}
            alt=""
            fill
            unoptimized={event.imageUrl.startsWith("/api/")}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="gradient-brand h-full w-full opacity-70" />
        )}

        {event.listingCount > 0 && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-pill bg-black/65 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur">
            <Ticket className="h-3 w-3" aria-hidden />
            {event.listingCount}
          </span>
        )}

        {proximity && (
          <span className="absolute right-3 top-3 rounded-pill bg-black/65 px-2 py-1 text-[11px] font-medium text-white backdrop-blur">
            {proximity}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--brand)]">
          {formatDateShort(event.date)}
        </p>
        <h3 className="mt-1 line-clamp-2 font-display text-base font-semibold leading-snug text-fg">
          {event.title}
        </h3>
        <p className="mt-1.5 flex items-start gap-1 text-xs text-fg-muted">
          <MapPin className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
          <span className="line-clamp-1">
            {event.venueName ? `${event.venueName} · ` : ""}
            {event.city}, {event.state}
          </span>
        </p>

        <div className="mt-4 flex items-end justify-between gap-2 pt-1">
          {hasTickets ? (
            <div>
              <p className="text-[11px] text-fg-subtle">A partir de</p>
              <p className="font-display text-lg font-semibold text-fg">
                {formatBRL(event.minPriceCents!)}
              </p>
            </div>
          ) : (
            <Badge tone="neutral">Sem ingressos ainda</Badge>
          )}

          <span className="rounded-pill gradient-brand px-3.5 py-1.5 text-xs font-semibold text-white transition group-hover:brightness-110">
            {hasTickets ? "Comprar" : "Anunciar"}
          </span>
        </div>
      </div>
    </SpotlightLink>
  );
}
