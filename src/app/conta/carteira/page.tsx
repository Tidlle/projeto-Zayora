import type { Metadata } from "next";
import { ArrowDownLeft, ArrowUpRight, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatBRL, formatDateTime } from "@/lib/format";
import { Badge, Card, EmptyState } from "@/components/ui/primitives";
import { WithdrawForm } from "./withdraw-form";

export const metadata: Metadata = { title: "Carteira" };

export default async function WalletPage() {
  const user = await requireUser();

  const [sales, commissions, withdrawals, pending] = await Promise.all([
    prisma.order.findMany({
      where: { sellerId: user.id, status: "CONCLUIDO" },
      orderBy: { releasedAt: "desc" },
      include: { event: { select: { title: true } } },
    }),
    prisma.commission.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { order: { include: { event: { select: { title: true } } } } },
    }),
    prisma.withdrawal.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.order.aggregate({
      where: {
        sellerId: user.id,
        status: { in: ["EM_CUSTODIA", "ENTREGUE"] },
      },
      _sum: { sellerPayoutCents: true },
    }),
  ]);

  const held = pending._sum.sellerPayoutCents ?? 0;

  type LedgerEntry = {
    id: string;
    kind: "in" | "out";
    title: string;
    subtitle?: string;
    statusLabel?: string;
    statusTone?: "success" | "warn" | "danger";
    amount: number;
    date: Date;
  };

  const entries: LedgerEntry[] = [
    ...sales.map((sale) => ({
      id: `sale-${sale.id}`,
      kind: "in" as const,
      title: `Venda — ${sale.event.title}`,
      subtitle: `Pedido ${sale.code}`,
      amount: sale.sellerPayoutCents,
      date: sale.releasedAt ?? sale.createdAt,
    })),
    ...commissions.map((commission) => ({
      id: `comm-${commission.id}`,
      kind: "in" as const,
      title: `Comissão de indicação — ${commission.order.event.title}`,
      amount: commission.amountCents,
      date: commission.createdAt,
    })),
    ...withdrawals.map((w) => ({
      id: `wd-${w.id}`,
      kind: "out" as const,
      title: `Saque via Pix (${w.pixKey})`,
      subtitle: w.failureReason ?? undefined,
      statusLabel:
        w.status === "PROCESSADO"
          ? "Enviado"
          : w.status === "FALHOU"
            ? "Estornado"
            : "Em processamento",
      statusTone:
        w.status === "PROCESSADO"
          ? ("success" as const)
          : w.status === "FALHOU"
            ? ("danger" as const)
            : ("warn" as const),
      amount: w.amountCents,
      date: w.createdAt,
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="ring-gradient p-6">
          <p className="text-sm text-fg-muted">Saldo disponível</p>
          <p className="mt-1 font-display text-4xl font-semibold text-fg">
            {formatBRL(user.balanceCents)}
          </p>
          <div className="mt-5">
            <WithdrawForm
              hasPixKey={Boolean(user.pixKey)}
              hasDocument={Boolean(user.document)}
              balanceCents={user.balanceCents}
            />
          </div>
        </Card>

        <Card className="p-6">
          <p className="text-sm text-fg-muted">Em custódia</p>
          <p className="mt-1 font-display text-4xl font-semibold text-fg">
            {formatBRL(held)}
          </p>
          <p className="mt-3 text-sm text-fg-muted">
            Valor de vendas já pagas pelo comprador, aguardando a confirmação de
            entrega (ou o fim do evento) para ser liberado.
          </p>
        </Card>
      </div>

      <section>
        <h2 className="mb-4 font-display text-xl font-semibold text-fg">
          Extrato
        </h2>
        {entries.length ? (
          <ul className="space-y-3">
            {entries.map((entry) => (
              <li key={entry.id}>
                <Card className="flex items-center justify-between gap-4 p-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        entry.kind === "in"
                          ? "bg-[color-mix(in_srgb,var(--success)_15%,transparent)] text-[color:var(--success)]"
                          : "bg-surface-hover text-fg-muted"
                      }`}
                      aria-hidden
                    >
                      {entry.kind === "in" ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium text-fg">
                          {entry.title}
                        </p>
                        {entry.statusLabel && (
                          <Badge tone={entry.statusTone ?? "neutral"}>
                            {entry.statusLabel}
                          </Badge>
                        )}
                      </div>
                      {entry.subtitle && (
                        <p className="text-xs text-fg-muted">{entry.subtitle}</p>
                      )}
                      <p className="text-xs text-fg-subtle">
                        {formatDateTime(entry.date)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-medium ${
                      entry.kind === "in"
                        ? "text-[color:var(--success)]"
                        : "text-fg"
                    }`}
                  >
                    {entry.kind === "in" ? "+" : "−"} {formatBRL(entry.amount)}
                  </span>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={<Wallet className="h-8 w-8" />}
            title="Nenhuma movimentação ainda"
            description="Suas vendas concluídas, comissões de indicação e saques via Pix aparecem aqui."
          />
        )}
      </section>
    </div>
  );
}
