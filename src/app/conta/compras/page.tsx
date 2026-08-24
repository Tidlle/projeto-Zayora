import type { Metadata } from "next";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatBRL, formatDateShort } from "@/lib/format";
import {
  ORDER_STATUS_LABEL,
  ORDER_STATUS_TONE,
  type OrderStatus,
} from "@/lib/domain";
import { Badge, Card, EmptyState } from "@/components/ui/primitives";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Minhas compras" };

export default async function PurchasesPage() {
  const user = await requireUser();

  const orders = await prisma.order.findMany({
    where: { buyerId: user.id },
    orderBy: { createdAt: "desc" },
    include: { event: true },
  });

  if (!orders.length) {
    return (
      <EmptyState
        icon={<ShoppingBag className="h-8 w-8" />}
        title="Você ainda não comprou ingressos"
        description="Encontre o evento que você quer e compre com o pagamento protegido pela custódia."
        action={<ButtonLink href="/eventos">Ver eventos</ButtonLink>}
      />
    );
  }

  return (
    <ul className="space-y-4">
      {orders.map((order) => {
        const status = order.status as OrderStatus;
        return (
          <li key={order.id}>
            <Link href={`/pedidos/${order.code}`}>
              <Card className="flex flex-wrap items-center justify-between gap-4 p-5 transition hover:border-border-strong">
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-wide text-fg-subtle">
                    {order.code}
                  </p>
                  <p className="mt-0.5 font-medium text-fg">
                    {order.event.title}
                  </p>
                  <p className="mt-0.5 text-sm text-fg-muted">
                    {formatDateShort(order.event.date)} · {order.quantity}{" "}
                    ingresso(s)
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-display text-lg font-semibold text-fg">
                    {formatBRL(order.totalCents)}
                  </span>
                  <Badge tone={ORDER_STATUS_TONE[status]}>
                    {ORDER_STATUS_LABEL[status]}
                  </Badge>
                </div>
              </Card>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
