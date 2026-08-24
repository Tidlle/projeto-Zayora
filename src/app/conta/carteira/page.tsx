import type { Metadata } from "next";
import { Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatBRL, formatDateTime } from "@/lib/format";
import { Card, EmptyState } from "@/components/ui/primitives";
import { WithdrawForm } from "./withdraw-form";

export const metadata: Metadata = { title: "Carteira" };

export default async function WalletPage() {
  const user = await requireUser();

  const [sales, commissions, pending] = await Promise.all([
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
    prisma.order.aggregate({
      where: {
        sellerId: user.id,
        status: { in: ["EM_CUSTODIA", "ENTREGUE"] },
      },
      _sum: { sellerPayoutCents: true },
    }),
  ]);

  const held = pending._sum.sellerPayoutCents ?? 0;

  const entries = [
    ...sales.map((sale) => ({
      id: sale.id,
      title: `Venda — ${sale.event.title}`,
      amount: sale.sellerPayoutCents,
      date: sale.releasedAt ?? sale.createdAt,
    })),
    ...commissions.map((commission) => ({
      id: commission.id,
      title: `Comissão de indicação — ${commission.order.event.title}`,
      amount: commission.amountCents,
      date: commission.createdAt,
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
              disabled={user.balanceCents <= 0}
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
            entrega para ser liberado.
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
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-fg">
                      {entry.title}
                    </p>
                    <p className="text-xs text-fg-subtle">
                      {formatDateTime(entry.date)}
                    </p>
                  </div>
                  <span className="shrink-0 font-medium text-[color:var(--success)]">
                    + {formatBRL(entry.amount)}
                  </span>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={<Wallet className="h-8 w-8" />}
            title="Nenhuma movimentação ainda"
            description="Suas vendas concluídas e comissões de indicação aparecem aqui."
          />
        )}
      </section>
    </div>
  );
}
