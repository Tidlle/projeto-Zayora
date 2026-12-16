import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Lock,
  Scale,
  TrendingUp,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatBRL, formatDateTime } from "@/lib/format";
import {
  ORDER_STATUS_LABEL,
  ORDER_STATUS_TONE,
  PLATFORM_FEE_RATE,
  type OrderStatus,
} from "@/lib/domain";
import { Badge, Card } from "@/components/ui/primitives";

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

  const operationalStats = [
    {
      label: "Usuários",
      value: String(users),
      icon: Users,
      tone: "neutral" as const,
    },
    {
      label: "Eventos",
      value: String(events),
      hint:
        pendingEventCovers > 0
          ? `${pendingEventCovers} capa(s) pendente(s)`
          : "Catálogo oficial",
      href: "/admin/eventos",
      icon: CalendarDays,
      highlight: pendingEventCovers > 0,
      tone: pendingEventCovers > 0 ? ("warn" as const) : ("neutral" as const),
    },
    {
      label: "Anúncios em análise",
      value: String(pendingListings),
      hint: pendingListings > 0 ? "Aguardando moderação" : "Fila zerada",
      href: "/admin/anuncios",
      icon: ClipboardList,
      highlight: pendingListings > 0,
      tone: pendingListings > 0 ? ("warn" as const) : ("success" as const),
    },
    {
      label: "Disputas abertas",
      value: String(openDisputes),
      hint: openDisputes > 0 ? "Requer atenção" : "Nenhuma aberta",
      href: "/admin/disputas",
      icon: Scale,
      highlight: openDisputes > 0,
      tone: openDisputes > 0 ? ("danger" as const) : ("success" as const),
    },
  ];

  const financialStats = [
    {
      label: "Vendas concluídas",
      value: formatBRL(completed._sum.totalCents ?? 0),
      hint: `${completed._count} pedido(s) finalizado(s)`,
      icon: CheckCircle2,
    },
    {
      label: `Receita da plataforma (${Math.round(PLATFORM_FEE_RATE * 100)}% + ${Math.round(PLATFORM_FEE_RATE * 100)}%)`,
      value: formatBRL(completed._sum.feeCents ?? 0),
      hint: "Taxas acumuladas",
      icon: TrendingUp,
    },
    {
      label: "Retido em custódia",
      value: formatBRL(escrow._sum.totalCents ?? 0),
      hint: `${escrow._count} pedido(s) em andamento`,
      icon: Lock,
    },
  ];

  return (
    <div className="space-y-8">
      <section aria-label="Indicadores operacionais">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {operationalStats.map((stat) => {
            const Icon = stat.icon;
            const content = (
              <Card
                className={`p-5 transition ${
                  stat.highlight
                    ? "border-[color-mix(in_srgb,var(--warning)_45%,var(--border))] bg-[color-mix(in_srgb,var(--warning)_4%,var(--surface))]"
                    : ""
                } ${stat.href ? "hover:border-border-strong" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-fg-muted">{stat.label}</p>
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-bg-elevated text-fg-muted border border-border">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-fg">
                  {stat.value}
                </p>
                {stat.hint && (
                  <p className="mt-1.5 text-xs text-fg-subtle">{stat.hint}</p>
                )}
              </Card>
            );
            return stat.href ? (
              <Link key={stat.label} href={stat.href} className="block">
                {content}
              </Link>
            ) : (
              <div key={stat.label}>{content}</div>
            );
          })}
        </div>
      </section>

      <section aria-label="Resumo financeiro">
        <div className="grid gap-4 sm:grid-cols-3">
          {financialStats.map((stat) => {
            const Icon = stat.icon;
            return (
              <Card key={stat.label} className="bg-bg-elevated p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-fg-muted">{stat.label}</p>
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-[color:var(--brand)] border border-border">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-fg">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-fg-subtle">{stat.hint}</p>
              </Card>
            );
          })}
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold text-fg">
            Pedidos recentes
          </h2>
          <span className="text-xs text-fg-subtle">
            Últimos {recentOrders.length} registros
          </span>
        </div>
        <div className="overflow-x-auto rounded-card border border-border bg-surface shadow-soft">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-bg-elevated text-left text-xs uppercase tracking-wide text-fg-subtle">
              <tr>
                <th className="px-4 py-3 font-medium">Código</th>
                <th className="px-4 py-3 font-medium">Evento</th>
                <th className="px-4 py-3 font-medium">Comprador</th>
                <th className="px-4 py-3 text-right font-medium">Valor</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Criado</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.map((order) => {
                const status = order.status as OrderStatus;
                return (
                  <tr
                    key={order.id}
                    className="border-t border-border transition hover:bg-surface-hover/60"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-medium">
                      <Link
                        href={`/pedidos/${order.code}`}
                        className="text-[color:var(--brand)] hover:underline"
                      >
                        {order.code}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-medium text-fg">
                      {order.event.title}
                    </td>
                    <td className="px-4 py-3 text-fg-muted">{order.buyer.name}</td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums text-fg">
                      {formatBRL(order.totalCents)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={ORDER_STATUS_TONE[status] ?? "neutral"}>
                        {ORDER_STATUS_LABEL[status] ?? order.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-fg-subtle">
                      {formatDateTime(order.createdAt)}
                    </td>
                  </tr>
                );
              })}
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
