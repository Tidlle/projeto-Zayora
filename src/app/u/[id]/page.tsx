import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, CalendarDays, Clock, ShieldCheck, Ticket } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import {
  formatBRL,
  formatDateShort,
  publicName,
  relativeTime,
} from "@/lib/format";
import { formatTicketCategory } from "@/lib/domain";
import { Avatar, Badge, Card, EmptyState } from "@/components/ui/primitives";

export async function generateMetadata(
  props: PageProps<"/u/[id]">,
): Promise<Metadata> {
  const { id } = await props.params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: { name: true },
  });
  if (!user) return { title: "Perfil não encontrado" };
  return { title: `${publicName(user.name)} — Perfil` };
}

function activityStatus(lastSeenAt: Date | null): {
  label: string;
  online: boolean;
} {
  if (!lastSeenAt) return { label: "Sem atividade recente", online: false };
  const diffMin = (Date.now() - lastSeenAt.getTime()) / 60000;
  if (diffMin <= 10) return { label: "Online agora", online: true };
  return { label: `Último acesso ${relativeTime(lastSeenAt)}`, online: false };
}

export default async function PublicProfilePage(props: PageProps<"/u/[id]">) {
  const { id } = await props.params;
  const session = await getSession();
  if (!session || (session.userId !== id && session.role !== "ADMIN")) {
    notFound();
  }

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      bio: true,
      verified: true,
      lastSeenAt: true,
      createdAt: true,
      listings: {
        where: {
          status: "APPROVED",
          event: { date: { gte: new Date() }, status: "PUBLISHED" },
        },
        orderBy: { createdAt: "desc" },
        include: {
          event: {
            select: { slug: true, title: true, date: true, city: true, state: true },
          },
        },
      },
      _count: {
        select: {
          sales: { where: { status: "CONCLUIDO" } },
          purchases: { where: { status: "CONCLUIDO" } },
          referrals: true,
        },
      },
    },
  });

  if (!user) notFound();

  const displayName = publicName(user.name);
  const activity = activityStatus(user.lastSeenAt);
  const memberSince = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(user.createdAt);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-10">
      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start gap-5">
          <Avatar name={user.name} size={64} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-semibold text-fg sm:text-3xl">
                {displayName}
              </h1>
              {user.verified && (
                <Badge tone="success">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
                  Identidade verificada
                </Badge>
              )}
              <Badge tone="neutral">Pessoa física</Badge>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${
                    activity.online
                      ? "bg-[color:var(--success)]"
                      : "bg-fg-subtle"
                  }`}
                  aria-hidden
                />
                {activity.label}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden />
                Membro desde {memberSince}
              </span>
            </div>

            {user.bio && (
              <p className="mt-3 max-w-2xl text-sm text-fg-muted">{user.bio}</p>
            )}
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-border pt-6 text-center">
          <div className="rounded-xl bg-bg p-3">
            <dt className="text-xs text-fg-subtle">Vendidos</dt>
            <dd className="mt-0.5 font-display text-2xl font-semibold text-fg">
              {user._count.sales}
            </dd>
          </div>
          <div className="rounded-xl bg-bg p-3">
            <dt className="text-xs text-fg-subtle">Comprados</dt>
            <dd className="mt-0.5 font-display text-2xl font-semibold text-fg">
              {user._count.purchases}
            </dd>
          </div>
          <div className="rounded-xl bg-bg p-3">
            <dt className="text-xs text-fg-subtle">Convidados</dt>
            <dd className="mt-0.5 font-display text-2xl font-semibold text-fg">
              {user._count.referrals}
            </dd>
          </div>
        </dl>

        <p className="mt-4 flex items-center gap-2 text-xs text-fg-subtle">
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-[color:var(--success)]"
            aria-hidden
          />
          Todas as negociações com {displayName} no Zayora contam com pagamento
          retido em custódia até após a confirmação do ingresso.
        </p>
      </Card>

      <section>
        <h2 className="mb-4 font-display text-xl font-semibold text-fg">
          Ingressos à venda ({user.listings.length})
        </h2>

        {user.listings.length ? (
          <ul className="space-y-3">
            {user.listings.map((listing) => {
              const ticketLabel = formatTicketCategory(listing.ticketType);
              return (
                <li key={listing.id}>
                  <Link href={`/eventos/${listing.event.slug}`}>
                    <Card className="flex flex-wrap items-center justify-between gap-4 p-4 transition hover:border-border-strong">
                      <div className="min-w-0">
                        <p className="font-medium text-fg">
                          {listing.event.title}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                            {formatDateShort(listing.event.date)}
                          </span>
                          <span>·</span>
                          <span>
                            {listing.event.city}/{listing.event.state}
                          </span>
                          <span>·</span>
                          <span>
                            {ticketLabel}
                            {listing.sector ? ` (${listing.sector})` : ""}
                          </span>
                          <span>·</span>
                          <span>
                            {listing.quantity} un.
                            {listing.sellTogether ? " (só vende junto)" : ""}
                          </span>
                        </p>
                      </div>
                      <div className="text-right">
                        {listing.previousPriceCents &&
                          listing.previousPriceCents > listing.priceCents && (
                            <p className="text-xs text-fg-subtle line-through">
                              {formatBRL(listing.previousPriceCents)}
                            </p>
                          )}
                        <p className="font-display text-xl font-semibold text-fg">
                          {formatBRL(listing.priceCents)}
                        </p>
                      </div>
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            icon={<Ticket className="h-8 w-8" />}
            title="Nenhum ingresso ativo no momento"
            description="Este usuário não possui anúncios publicados agora."
          />
        )}
      </section>
    </div>
  );
}
