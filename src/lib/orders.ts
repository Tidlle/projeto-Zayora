import "server-only";

import { prisma } from "@/lib/prisma";
import { notify } from "@/lib/notifications";
import { formatBRL } from "@/lib/format";
import { REFERRAL_SHARE_RATE, type OrderStatus } from "@/lib/domain";

/**
 * Operações de liquidação de um pedido.
 *
 * Liberar e reembolsar acontecem em quatro caminhos diferentes — confirmação do
 * comprador, decisão de disputa, cancelamento e as rotinas automáticas. Manter
 * uma cópia só evita que eles divirjam (a comissão de indicação, por exemplo,
 * já estava faltando no caminho da disputa).
 */

/** Campos que qualquer caminho de liquidação precisa conhecer. */
export type SettleableOrder = {
  id: string;
  code: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  quantity: number;
  totalCents: number;
  feeCents: number;
  sellerPayoutCents: number;
};

/** Código curto e legível, sem caracteres ambíguos (0/O, 1/I). */
export function generateOrderCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let index = 0; index < 6; index++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `ZY-${code}`;
}

export async function logOrderEvent(
  orderId: string,
  type: string,
  message: string,
) {
  await prisma.orderEvent.create({ data: { orderId, type, message } });
}

/** Paga a quem indicou o comprador uma fatia da taxa da plataforma. */
async function payReferralCommission(order: SettleableOrder) {
  const buyer = await prisma.user.findUnique({
    where: { id: order.buyerId },
    select: { referredById: true },
  });
  if (!buyer?.referredById) return;

  const amountCents = Math.round(order.feeCents * REFERRAL_SHARE_RATE);
  if (amountCents <= 0) return;

  await prisma.$transaction([
    prisma.commission.create({
      data: { userId: buyer.referredById, orderId: order.id, amountCents },
    }),
    prisma.user.update({
      where: { id: buyer.referredById },
      data: { balanceCents: { increment: amountCents } },
    }),
  ]);

  await notify({
    userId: buyer.referredById,
    type: "COMMISSION",
    title: "Você ganhou comissão",
    body: `Uma compra do seu indicado foi concluída e ${formatBRL(amountCents)} entraram na sua carteira.`,
    link: "/conta/carteira",
  });
}

/**
 * Conclui o pedido e credita o vendedor.
 *
 * `confirmedByBuyer` distingue a confirmação real do comprador da liberação
 * decidida pela plataforma (prazo vencido ou disputa) — só a primeira preenche
 * `confirmedAt`.
 */
export async function releaseEscrowToSeller(
  order: SettleableOrder,
  options: {
    timelineType: string;
    timelineMessage: string;
    sellerNotice: string;
    buyerNotice?: string;
    confirmedByBuyer?: boolean;
  },
) {
  const now = new Date();

  await prisma.$transaction([
    prisma.order.update({
      where: { id: order.id },
      data: {
        status: "CONCLUIDO" satisfies OrderStatus,
        releasedAt: now,
        ...(options.confirmedByBuyer ? { confirmedAt: now } : {}),
      },
    }),
    prisma.user.update({
      where: { id: order.sellerId },
      data: { balanceCents: { increment: order.sellerPayoutCents } },
    }),
  ]);

  await logOrderEvent(order.id, options.timelineType, options.timelineMessage);
  await payReferralCommission(order);

  await notify({
    userId: order.sellerId,
    type: "ORDER_COMPLETED",
    title: "Pagamento liberado",
    body: options.sellerNotice,
    link: `/pedidos/${order.code}`,
  });

  if (options.buyerNotice) {
    await notify({
      userId: order.buyerId,
      type: "ORDER_COMPLETED",
      title: "Pedido concluído",
      body: options.buyerNotice,
      link: `/pedidos/${order.code}`,
    });
  }
}

/** Devolve o valor ao comprador e recoloca os ingressos no anúncio. */
export async function refundBuyer(
  order: SettleableOrder,
  options: {
    timelineType: string;
    timelineMessage: string;
    buyerNotice: string;
    sellerNotice?: string;
  },
) {
  const listing = await prisma.listing.findUnique({
    where: { id: order.listingId },
    select: { status: true },
  });

  await prisma.$transaction([
    prisma.order.update({
      where: { id: order.id },
      data: {
        status: "REEMBOLSADO" satisfies OrderStatus,
        cancelledAt: new Date(),
      },
    }),
    prisma.listing.update({
      where: { id: order.listingId },
      data: {
        quantity: { increment: order.quantity },
        // Só reabre o anúncio que tinha esgotado — um anúncio cancelado ou
        // recusado pelo vendedor não deve voltar ao ar por causa disso.
        ...(listing?.status === "SOLD" ? { status: "APPROVED" } : {}),
      },
    }),
  ]);

  await logOrderEvent(order.id, options.timelineType, options.timelineMessage);

  await notify({
    userId: order.buyerId,
    type: "ORDER_REFUNDED",
    title: "Valor devolvido",
    body: options.buyerNotice,
    link: `/pedidos/${order.code}`,
  });

  if (options.sellerNotice) {
    await notify({
      userId: order.sellerId,
      type: "ORDER_REFUNDED",
      title: "Pedido cancelado",
      body: options.sellerNotice,
      link: `/pedidos/${order.code}`,
    });
  }
}
