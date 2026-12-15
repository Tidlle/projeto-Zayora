import type { Metadata } from "next";
import Link from "next/link";
import { ScaleIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatBRL, formatDateTime, relativeTime } from "@/lib/format";
import {
  DISPUTE_REASONS,
  DISPUTE_STATUS_LABEL,
  type DisputeStatus,
} from "@/lib/domain";
import { AiBadge, Badge, Card, EmptyState, Input } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { resolveDispute } from "../actions";

export const metadata: Metadata = { title: "Disputas" };

export default async function DisputesPage() {
  const disputes = await prisma.dispute.findMany({
    orderBy: [{ resolvedAt: "asc" }, { createdAt: "desc" }],
    include: {
      openedBy: { select: { name: true } },
      order: {
        include: {
          event: { select: { title: true, slug: true } },
          buyer: { select: { name: true } },
          seller: { select: { name: true } },
        },
      },
    },
  });

  if (!disputes.length) {
    return (
      <EmptyState
        icon={<ScaleIcon className="h-8 w-8" />}
        title="Nenhuma disputa aberta"
        description="Quando um comprador ou vendedor relatar um problema, o caso aparece aqui."
      />
    );
  }

  return (
    <ul className="space-y-4">
      {disputes.map((dispute) => {
        const status = dispute.status as DisputeStatus;
        const open = status === "ABERTA" || status === "EM_ANALISE";
        const reason =
          DISPUTE_REASONS.find((item) => item.value === dispute.reason)?.label ??
          dispute.reason;

        return (
          <li key={dispute.id}>
            <Card className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <Link
                    href={`/pedidos/${dispute.order.code}`}
                    className="font-medium text-fg hover:underline"
                  >
                    {dispute.order.code} — {dispute.order.event.title}
                  </Link>
                  <p className="mt-0.5 text-sm text-fg-muted">
                    {reason} · aberta por {dispute.openedBy.name}{" "}
                    {relativeTime(dispute.createdAt)}
                  </p>
                  <p className="mt-1 text-xs text-fg-subtle">
                    Comprador: {dispute.order.buyer.name} · Vendedor:{" "}
                    {dispute.order.seller.name} ·{" "}
                    {formatBRL(dispute.order.totalCents)}
                  </p>
                </div>
                <Badge tone={open ? "danger" : "neutral"}>
                  {DISPUTE_STATUS_LABEL[status]}
                </Badge>
              </div>

              <p className="mt-4 whitespace-pre-wrap rounded-xl border border-border bg-bg-elevated px-3.5 py-3 text-sm text-fg-muted">
                {dispute.description}
              </p>

              {dispute.aiSummary && (
                <div className="mt-3 rounded-xl border border-border px-3.5 py-3">
                  <AiBadge label="Resumo IA" />
                  <p className="mt-2 whitespace-pre-wrap text-sm text-fg-muted">
                    {dispute.aiSummary}
                  </p>
                  <p className="mt-2 text-xs text-fg-subtle">
                    Sugestão automática — a decisão final é sempre humana.
                  </p>
                </div>
              )}

              {dispute.order.deliveryNote && (
                <p className="mt-3 text-sm text-fg-muted">
                  <strong className="text-fg">Entrega registrada:</strong>{" "}
                  {dispute.order.deliveryNote}
                </p>
              )}

              {open ? (
                <form
                  action={resolveDispute}
                  className="mt-5 flex flex-wrap items-center gap-2"
                >
                  <input type="hidden" name="disputeId" value={dispute.id} />
                  <Input
                    name="resolution"
                    placeholder="Justificativa da decisão"
                    aria-label="Justificativa"
                    className="h-9 min-w-[180px] flex-1"
                  />
                  <Button
                    type="submit"
                    name="favor"
                    value="comprador"
                    size="sm"
                    variant="outline"
                    className="border-[color-mix(in_srgb,var(--danger)_35%,transparent)] text-[color:var(--danger)] hover:bg-[color-mix(in_srgb,var(--danger)_10%,transparent)]"
                  >
                    Reembolsar comprador
                  </Button>
                  <Button type="submit" name="favor" value="vendedor" size="sm">
                    Liberar ao vendedor
                  </Button>
                </form>
              ) : (
                <p className="mt-4 rounded-xl border border-border bg-bg-elevated px-3.5 py-3 text-sm text-fg">
                  <strong>Resolução:</strong> {dispute.resolution}
                  {dispute.resolvedAt && (
                    <span className="block text-xs text-fg-subtle">
                      {formatDateTime(dispute.resolvedAt)}
                    </span>
                  )}
                </p>
              )}
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
