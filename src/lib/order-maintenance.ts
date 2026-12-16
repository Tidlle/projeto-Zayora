import "server-only";

import { prisma } from "@/lib/prisma";
import { notify } from "@/lib/notifications";
import { formatBRL, formatDateTime } from "@/lib/format";
import { logOrderEvent, refundBuyer, releaseEscrowToSeller } from "@/lib/orders";
import {
  AUTO_RELEASE_AFTER_EVENT_HOURS,
  BUYER_REVIEW_WINDOW_HOURS,
  MIN_DELIVERY_WINDOW_HOURS,
  OFFER_EXPIRES_HOURS,
  UNPAID_ORDER_EXPIRES_HOURS,
  autoReleaseAt,
  deliveryDeadlineAt,
} from "@/lib/domain";

/**
 * Rotina que destrava pedidos parados. Sem ela, um pedido fica preso para
 * sempre quando uma das partes some.
 *
 * É idempotente: cada regra filtra por status, então rodar duas vezes seguidas
 * não faz nada na segunda. Pode ser chamada quantas vezes quiser.
 */

const hoursAgo = (now: Date, amount: number) =>
  new Date(now.getTime() - amount * 60 * 60 * 1000);

export type MaintenanceReport = {
  ranAt: string;
  expiredUnpaid: string[];
  refundedUndelivered: string[];
  releasedToSeller: string[];
  expiredOffers: number;
};

/** Pedidos criados e nunca pagos são encerrados. */
async function expireUnpaidOrders(now: Date) {
  const orders = await prisma.order.findMany({
    where: {
      status: "AGUARDANDO_PAGAMENTO",
      OR: [
        { reservedUntil: { lte: now } },
        {
          reservedUntil: null,
          createdAt: { lt: hoursAgo(now, UNPAID_ORDER_EXPIRES_HOURS) },
        },
      ],
    },
    include: {
      event: { select: { title: true } },
      listing: { select: { status: true } },
    },
  });

  for (const order of orders) {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: order.id, status: "AGUARDANDO_PAGAMENTO" },
        data: { status: "CANCELADO", cancelledAt: now },
      });
      if (updated.count === 0) return;

      // Pedidos com reserva de checkout já tinham abatido o estoque na criação.
      if (order.reservedUntil) {
        await tx.listing.update({
          where: { id: order.listingId },
          data: {
            quantity: { increment: order.quantity },
            ...(order.listing.status === "SOLD" ? { status: "APPROVED" } : {}),
          },
        });
      }
    });

    await logOrderEvent(
      order.id,
      "CANCELADO",
      order.reservedUntil
        ? "Pedido cancelado automaticamente: a reserva de checkout expirou sem pagamento."
        : `Pedido cancelado automaticamente: pagamento não foi feito em ${UNPAID_ORDER_EXPIRES_HOURS}h.`,
    );

    await notify({
      userId: order.buyerId,
      type: "ORDER_EXPIRED",
      title: "Pedido expirado",
      body: `O pedido ${order.code} de ${order.event.title} foi cancelado por falta de pagamento. O ingresso continua disponível se você quiser tentar de novo.`,
      link: `/pedidos/${order.code}`,
    });
  }

  return orders.map((order) => order.code);
}

/** Pedidos pagos que o vendedor nunca entregou são devolvidos ao comprador. */
async function refundUndeliveredOrders(now: Date) {
  const candidates = await prisma.order.findMany({
    where: {
      status: "EM_CUSTODIA",
      paidAt: { not: null, lt: hoursAgo(now, MIN_DELIVERY_WINDOW_HOURS) },
    },
    include: { event: { select: { title: true, date: true } } },
  });

  const overdue = candidates.filter(
    (order) =>
      order.paidAt && deliveryDeadlineAt(order.paidAt, order.event.date) <= now,
  );

  for (const order of overdue) {
    await refundBuyer(order, {
      timelineType: "REEMBOLSADO",
      timelineMessage:
        "Reembolso automático: o vendedor não registrou a entrega dentro do prazo.",
      buyerNotice: `O vendedor não enviou o ingresso de ${order.event.title} no prazo. Devolvemos ${formatBRL(order.totalCents)} automaticamente.`,
      sellerNotice: `O pedido ${order.code} foi cancelado porque a entrega não foi registrada no prazo. O valor voltou para o comprador.`,
    });
  }

  return overdue.map((order) => order.code);
}

/**
 * Pedidos entregues e não contestados são liberados ao vendedor depois do
 * evento. O silêncio do comprador, passado o evento, vale como confirmação.
 */
async function releaseDeliveredOrders(now: Date) {
  const orders = await prisma.order.findMany({
    where: {
      status: "ENTREGUE",
      event: {
        is: { date: { lt: hoursAgo(now, AUTO_RELEASE_AFTER_EVENT_HOURS) } },
      },
      OR: [
        { confirmedAt: { not: null } },
        {
          deliveredAt: {
            not: null,
            lt: hoursAgo(now, BUYER_REVIEW_WINDOW_HOURS),
          },
        },
      ],
    },
    include: { event: { select: { title: true, date: true } } },
  });

  const due = orders.filter(
    (order) =>
      Boolean(order.confirmedAt) ||
      (order.deliveredAt &&
        autoReleaseAt(order.deliveredAt, order.event.date) <= now),
  );

  for (const order of due) {
    await releaseEscrowToSeller(order, {
      timelineType: "CONCLUIDO",
      timelineMessage: `Liberação automática: o evento já aconteceu e nenhuma disputa foi aberta. ${formatBRL(order.sellerPayoutCents)} liberados.`,
      sellerNotice: `${formatBRL(order.sellerPayoutCents)} de ${order.event.title} foram creditados automaticamente na sua carteira.`,
      buyerNotice: `O pedido ${order.code} foi concluído automaticamente após o evento. Se algo deu errado, fale com o suporte.`,
    });
  }

  return due.map((order) => order.code);
}

export async function runOrderMaintenance(
  now = new Date(),
): Promise<MaintenanceReport> {
  // A ordem importa: devolver antes de liberar evita que um pedido entre nas
  // duas regras na mesma rodada.
  const expiredUnpaid = await expireUnpaidOrders(now);
  const refundedUndelivered = await refundUndeliveredOrders(now);
  const releasedToSeller = await releaseDeliveredOrders(now);
  const expiredOffers = await prisma.offer.updateMany({
    where: {
      status: "PENDING",
      createdAt: { lt: hoursAgo(now, OFFER_EXPIRES_HOURS) },
    },
    data: { status: "EXPIRED" },
  });

  return {
    ranAt: formatDateTime(now),
    expiredUnpaid,
    refundedUndelivered,
    releasedToSeller,
    expiredOffers: expiredOffers.count,
  };
}
