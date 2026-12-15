import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, FileText } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatBRL, formatDateShort, relativeTime } from "@/lib/format";
import { formatTicketCategory } from "@/lib/domain";
import { Badge, Card, EmptyState, Input } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { approveListing, rejectListing } from "../actions";

export const metadata: Metadata = { title: "Moderação de anúncios" };

export default async function ModerationPage() {
  const listings = await prisma.listing.findMany({
    where: { status: "PENDING" },
    orderBy: { createdAt: "asc" },
    include: {
      event: true,
      seller: {
        select: {
          name: true,
          email: true,
          createdAt: true,
          _count: { select: { sales: { where: { status: "CONCLUIDO" } } } },
        },
      },
    },
  });

  if (!listings.length) {
    return (
      <EmptyState
        icon={<CheckCircle2 className="h-8 w-8" />}
        title="Nenhum anúncio na fila"
        description="Todos os anúncios enviados já foram revisados."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-bg-elevated px-4 py-3">
        <p className="text-sm text-fg-muted">
          <strong className="font-semibold text-fg">{listings.length}</strong>{" "}
          {listings.length === 1 ? "anúncio aguardando revisão" : "anúncios aguardando revisão"}
        </p>
        <span className="text-xs text-fg-subtle">
          Ordenado do mais antigo para o mais recente
        </span>
      </div>

      <ul className="space-y-4">
      {listings.map((listing) => {
        const ticketLabel = formatTicketCategory(listing.ticketType);
        const risk = listing.aiRiskScore;

        return (
          <li key={listing.id}>
            <Card className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <Link
                    href={`/eventos/${listing.event.slug}`}
                    className="font-medium text-fg hover:underline"
                  >
                    {listing.event.title}
                  </Link>
                  <p className="mt-0.5 text-sm text-fg-muted">
                    {formatDateShort(listing.event.date)} · {ticketLabel}
                    {listing.sector ? ` · ${listing.sector}` : ""} ·{" "}
                    {listing.quantity} un.
                  </p>
                  <p className="mt-1 text-xs text-fg-subtle">
                    {listing.seller.name} ({listing.seller.email}) ·{" "}
                    {listing.seller._count.sales} venda(s) · conta criada{" "}
                    {relativeTime(listing.seller.createdAt)} · enviado{" "}
                    {relativeTime(listing.createdAt)}
                  </p>
                </div>

                <div className="text-right">
                  <p className="font-display text-lg font-semibold text-fg">
                    {formatBRL(listing.priceCents)}
                  </p>
                  {listing.aiFairPriceCents && (
                    <p className="text-xs text-fg-subtle">
                      Referência: {formatBRL(listing.aiFairPriceCents)}
                    </p>
                  )}
                  <Badge
                    tone={
                      risk === null
                        ? "neutral"
                        : risk >= 60
                          ? "danger"
                          : risk >= 30
                            ? "warn"
                            : "success"
                    }
                    className="mt-1.5"
                  >
                    <AlertTriangle className="h-3 w-3" aria-hidden />
                    {risk === null ? "Sem análise" : `Risco ${risk}`}
                  </Badge>
                </div>
              </div>

              {listing.aiRiskReason && (
                <p className="mt-3 rounded-xl border border-border bg-bg-elevated px-3.5 py-2.5 text-sm text-fg-muted">
                  {listing.aiRiskReason}
                </p>
              )}

              {listing.notes && (
                <p className="mt-3 text-sm text-fg-muted">“{listing.notes}”</p>
              )}

              {listing.vaultEnabled && (
                <p className="mt-3 text-xs font-medium text-[color:var(--success)]">
                  Cofre Automático ativo para este anúncio
                  {listing.vaultFileUrl ? " (arquivo oficial pré-depositado)" : " (link(s) oficial(is) criptografado(s))"}.
                </p>
              )}

              {listing.proofUrl ? (
                <a
                  href={listing.proofUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[color:var(--brand)] hover:underline"
                >
                  <FileText className="h-4 w-4" aria-hidden /> Ver comprovante
                </a>
              ) : (
                <p className="mt-3 text-xs text-[color:var(--warning)]">
                  Sem comprovante anexado.
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <form action={approveListing}>
                  <input type="hidden" name="listingId" value={listing.id} />
                  <Button type="submit" size="sm">
                    Aprovar e publicar
                  </Button>
                </form>

                <form
                  action={rejectListing}
                  className="flex flex-1 flex-wrap items-center gap-2"
                >
                  <input type="hidden" name="listingId" value={listing.id} />
                  <Input
                    name="reason"
                    placeholder="Motivo da recusa (opcional)"
                    aria-label="Motivo da recusa"
                    className="h-9 min-w-[180px] flex-1"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant="outline"
                    className="border-[color-mix(in_srgb,var(--danger)_35%,transparent)] text-[color:var(--danger)] hover:bg-[color-mix(in_srgb,var(--danger)_10%,transparent)]"
                  >
                    Recusar
                  </Button>
                </form>
              </div>
            </Card>
          </li>
        );
      })}
      </ul>
    </div>
  );
}
