import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatBRL, formatDateTime } from "@/lib/format";
import { PLATFORM_FEE_RATE } from "@/lib/domain";
import { Card } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Painel" };

export default async function AdminHome() {
  const [
    users,
    events,
    pendingEventCovers,
    pendingListings,
    openDisputes,
    completed,
    escrow,
    recentOrders,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.event.count(),
    prisma.event.count({ where: { pendingImageUrl: { not: null } } }),
    prisma.listing.count({ where: { status: "PENDING" } }),
    prisma.dispute.count({ where: { status: { in: ["ABERTA", "EM_ANALISE"] } } }),
    prisma.order.aggregate({
      where: { status: "CONCLUIDO" },
      _sum: { totalCents: true, feeCents: true },
      _count: true,
    }),
    prisma.order.aggregate({
      where: { status: { in: ["EM_CUSTODIA", "ENTREGUE"] } },
      _sum: { totalCents: true },
      _count: true,
    }),
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        event: { select: { title: true } },
        buyer: { select: { name: true } },
      },
    }),
  ]);

  const stats = [
    { label: "Usuários", value: String(users) },
    {
      label:
        pendingEventCovers > 0
          ? `Eventos (${pendingEventCovers} capa pendente)`
          : "Eventos",
      value: String(events),
      href: "/admin/eventos",
    },
    {
      label: "Anúncios em análise",
      value: String(pendingListings),
      href: "/admin/anuncios",
    },
    {
      label: "Disputas abertas",
      value: String(openDisputes),
      href: "/admin/disputas",
    },
    {
      label: "Vendas concluídas",
      value: `${completed._count} · ${formatBRL(completed._sum.totalCents ?? 0)}`,
    },
    {
      label: `Receita (taxa de ${Math.round(PLATFORM_FEE_RATE * 100)}%)`,
      value: formatBRL(completed._sum.feeCents ?? 0),
    },
    {
      label: "Retido em custódia",
      value: `${escrow._count} · ${formatBRL(escrow._sum.totalCents ?? 0)}`,
    },
  ];

  return (
    <div className="space-y-10">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const content = (
            <Card className="p-5 transition hover:border-border-strong">
              <p className="text-sm text-fg-muted">{stat.label}</p>
              <p className="mt-1 font-display text-2xl font-semibold text-fg">
                {stat.value}
              </p>
            </Card>
          );
          return stat.href ? (
            <Link key={stat.label} href={stat.href}>
              {content}
            </Link>
          ) : (
            <div key={stat.label}>{content}</div>
          );
        })}
      </div>

      <section>
        <h2 className="mb-4 font-display text-xl font-semibold text-fg">
          Pedidos recentes
        </h2>
        <div className="overflow-x-auto rounded-card border border-border">
          <table className="w-full min-w-[600px] text-sm">
            <thead className="bg-surface text-left text-xs uppercase tracking-wide text-fg-subtle">
              <tr>
                <th className="px-4 py-3 font-medium">Código</th>
                <th className="px-4 py-3 font-medium">Evento</th>
                <th className="px-4 py-3 font-medium">Comprador</th>
                <th className="px-4 py-3 font-medium">Valor</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Criado</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.map((order) => (
                <tr key={order.id} className="border-t border-border">
                  <td className="px-4 py-3">
                    <Link
                      href={`/pedidos/${order.code}`}
                      className="text-[color:var(--brand)] hover:underline"
                    >
                      {order.code}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-fg">{order.event.title}</td>
                  <td className="px-4 py-3 text-fg-muted">{order.buyer.name}</td>
                  <td className="px-4 py-3 text-fg">
                    {formatBRL(order.totalCents)}
                  </td>
                  <td className="px-4 py-3 text-fg-muted">{order.status}</td>
                  <td className="px-4 py-3 text-fg-subtle">
                    {formatDateTime(order.createdAt)}
                  </td>
                </tr>
              ))}
              {!recentOrders.length && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-fg-subtle">
                    Nenhum pedido ainda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
