import "server-only";

import { prisma } from "@/lib/prisma";
import { notify } from "@/lib/notifications";
import { formatBRL } from "@/lib/format";
import { triggerCompetitorReactions } from "@/lib/competitor-pricing";
import { revalidateCatalog } from "@/lib/queries";
import {
  calcOrderAmounts,
  REFERRAL_SHARE_RATE,
  type OrderStatus,
} from "@/lib/domain";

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
  revalidateCatalog();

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

/**
 * Confirma de forma atômica e idempotente o pagamento de um pedido
 * (chamado tanto no modo simulado imediato quanto pelo webhook do Asaas).
 */
export async function confirmOrderPayment(params: {
  orderId: string;
  method: "PIX" | "CARTAO";
  provider: "SIMULADO" | "ASAAS";
  externalPaymentId?: string | null;
  paymentFeeCents: number;
  totalCents: number;
}): Promise<{ ok: true; alreadyPaid?: boolean } | { ok: false; error: string }> {
  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    include: {
      listing: {
        select: { status: true, absorbsBuyerFee: true, sector: true },
      },
      event: { select: { id: true, title: true, slug: true } },
    },
  });
  if (!order) return { ok: false, error: "Pedido não encontrado." };

  if (order.status !== "AGUARDANDO_PAGAMENTO") {
    if (["EM_CUSTODIA", "ENTREGUE", "CONCLUIDO"].includes(order.status)) {
      return { ok: true, alreadyPaid: true };
    }
    return { ok: false, error: "Este pedido não está mais aguardando pagamento." };
  }

  const recalculated = calcOrderAmounts(
    order.unitPriceCents,
    order.quantity,
    params.paymentFeeCents,
    order.listing.absorbsBuyerFee,
  );

  const now = new Date();
  const paid = await prisma.$transaction(async (tx) => {
    if (!order.reservedUntil) {
      const decremented = await tx.listing.updateMany({
        where: {
          id: order.listingId,
          status: "APPROVED",
          quantity: { gte: order.quantity },
        },
        data: { quantity: { decrement: order.quantity } },
      });
      if (decremented.count === 0) return false;

      const updatedListing = await tx.listing.findUnique({
        where: { id: order.listingId },
        select: { quantity: true },
      });
      if (updatedListing && updatedListing.quantity === 0) {
        await tx.listing.update({
          where: { id: order.listingId },
          data: { status: "SOLD" },
        });
      }
    }

    const updatedOrder = await tx.order.updateMany({
      where: { id: order.id, status: "AGUARDANDO_PAGAMENTO" },
      data: {
        status: "EM_CUSTODIA" satisfies OrderStatus,
        paymentMethod: params.method,
        paymentProvider: params.provider,
        ...(params.externalPaymentId
          ? { externalPaymentId: params.externalPaymentId }
          : {}),
        paymentFeeCents: recalculated.paymentFeeCents,
        totalCents: recalculated.totalCents,
        sellerPayoutCents: recalculated.sellerPayoutCents,
        paidAt: now,
        reservedUntil: null,
      },
    });

    return updatedOrder.count > 0;
  });

  if (!paid) {
    return {
      ok: false,
      error: "O vendedor não tem mais essa quantidade disponível.",
    };
  }

  await logOrderEvent(
    order.id,
    "PAGO",
    `Pagamento de ${formatBRL(recalculated.totalCents)} confirmado via ${params.method}. Valor retido em custódia.`,
  );
  revalidateCatalog();

  await notify({
    userId: order.sellerId,
    type: "ORDER_PAID",
    title: "Ingresso vendido — envie agora",
    body: `O comprador pagou pelo ingresso (${formatBRL(recalculated.sellerPayoutCents)} líquidos para você). Envie pela plataforma para liberar seu pagamento.`,
    link: `/pedidos/${order.code}`,
  });

  await triggerCompetitorReactions({
    eventId: order.event.id,
    eventTitle: order.event.title,
    eventSlug: order.event.slug,
    excludeListingId: order.listingId,
    excludeSellerId: order.sellerId,
    sector: order.listing.sector,
    priceCents: order.unitPriceCents,
    moment: "SALE",
  });

  return { ok: true };
}
