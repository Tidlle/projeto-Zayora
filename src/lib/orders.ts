import "server-only";

import { prisma } from "@/lib/prisma";
import { notify } from "@/lib/notifications";
import { formatBRL } from "@/lib/format";
import { triggerCompetitorReactions } from "@/lib/competitor-pricing";
import { revalidateCatalog } from "@/lib/queries";
import { logger } from "@/lib/logger";
import { payments } from "@/lib/payments";
import { decryptVaultLinks, encryptVaultLinks } from "@/lib/vault";
import {
  calcOrderAmounts,
  calcSellerServiceFeeCents,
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
  subtotalCents?: number;
  totalCents: number;
  feeCents: number;
  sellerPayoutCents: number;
  autoDelivered?: boolean;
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

  const baseFeeCents =
    order.subtotalCents !== undefined
      ? calcSellerServiceFeeCents(order.subtotalCents)
      : Math.round(order.feeCents / 2);
  const amountCents = Math.round(baseFeeCents * REFERRAL_SHARE_RATE);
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

  const released = await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: {
        id: order.id,
        status: { in: ["EM_CUSTODIA", "ENTREGUE", "EM_DISPUTA"] },
      },
      data: {
        status: "CONCLUIDO" satisfies OrderStatus,
        releasedAt: now,
        ...(options.confirmedByBuyer ? { confirmedAt: now } : {}),
      },
    });
    if (updated.count === 0) return false;

    await tx.user.update({
      where: { id: order.sellerId },
      data: { balanceCents: { increment: order.sellerPayoutCents } },
    });
    return true;
  });

  if (!released) return;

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

/** Devolve o valor ao comprador e recoloca os ingressos no anúncio (exceto unidades já reveladas do cofre). */
export async function refundBuyer(
  order: SettleableOrder,
  options: {
    timelineType: string;
    timelineMessage: string;
    buyerNotice: string;
    sellerNotice?: string;
  },
) {
  const [listing, orderMeta] = await Promise.all([
    prisma.listing.findUnique({
      where: { id: order.listingId },
      select: { status: true, vaultEnabled: true },
    }),
    prisma.order.findUnique({
      where: { id: order.id },
      select: {
        status: true,
        autoDelivered: true,
        paymentProvider: true,
        externalPaymentId: true,
      },
    }),
  ]);

  if (
    !orderMeta ||
    !["EM_CUSTODIA", "ENTREGUE", "EM_DISPUTA"].includes(orderMeta.status)
  ) {
    return;
  }

  let gatewayRefundNote = "";
  if (orderMeta.paymentProvider === "ASAAS" && orderMeta.externalPaymentId) {
    const refundRes = await payments().refundPayment(
      orderMeta.externalPaymentId,
      options.timelineMessage,
    );
    if (!refundRes.ok) {
      logger.error("asaas.refund.failed", {
        component: "orders",
        operation: "refundBuyer",
        orderId: order.id,
        orderCode: order.code,
        externalPaymentId: orderMeta.externalPaymentId,
        outcome: "gateway_refund_failed",
        errorMessage: refundRes.error,
      });
      gatewayRefundNote = ` (Atenção: falha no estorno automático Asaas: ${refundRes.error})`;
    }
  }

  const wasAutoDelivered = Boolean(orderMeta.autoDelivered);

  const refunded = await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: {
        id: order.id,
        status: { in: ["EM_CUSTODIA", "ENTREGUE", "EM_DISPUTA"] },
      },
      data: {
        status: "REEMBOLSADO" satisfies OrderStatus,
        cancelledAt: new Date(),
      },
    });
    if (updated.count === 0) return false;

    // Se o link/arquivo do Cofre já foi revelado ao comprador reembolsado,
    // não devolvemos essa unidade automaticamente ao estoque ativo para
    // evitar revender um link/QR já visualizado.
    if (!wasAutoDelivered) {
      await tx.listing.update({
        where: { id: order.listingId },
        data: {
          quantity: { increment: order.quantity },
          ...(listing?.status === "SOLD" ? { status: "APPROVED" } : {}),
        },
      });
    }
    return true;
  });

  if (!refunded) return;

  if (wasAutoDelivered) {
    logger.info("vault.refund.stock_guarded", {
      component: "orders",
      operation: "refundBuyer",
      orderId: order.id,
      orderCode: order.code,
      listingId: order.listingId,
      quantity: order.quantity,
      outcome: "exposed_vault_units_not_relisted",
    });
  }

  await logOrderEvent(
    order.id,
    options.timelineType,
    `${options.timelineMessage}${gatewayRefundNote}`,
  );
  revalidateCatalog();

  await notify({
    userId: order.buyerId,
    type: "ORDER_REFUNDED",
    title: "Valor devolvido",
    body: options.buyerNotice,
    link: `/pedidos/${order.code}`,
  });

  const extraVaultWarning = wasAutoDelivered
    ? " Por segurança, os ingressos entregues pelo Cofre não voltaram ao ar automaticamente (gere um novo link/arquivo caso queira anunciar novamente)."
    : "";

  if (options.sellerNotice || wasAutoDelivered) {
    await notify({
      userId: order.sellerId,
      type: "ORDER_REFUNDED",
      title: "Pedido cancelado",
      body: `${options.sellerNotice ?? `O pedido ${order.code} foi reembolsado.`}${extraVaultWarning}`,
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
}): Promise<
  | { ok: true; alreadyPaid?: boolean; autoDelivered?: boolean }
  | { ok: false; error: string }
> {
  const startedAt = Date.now();
  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    include: {
      listing: {
        select: {
          status: true,
          absorbsBuyerFee: true,
          sector: true,
          vaultEnabled: true,
        },
      },
      event: { select: { id: true, title: true, slug: true, boxOffice: true } },
    },
  });
  if (!order) return { ok: false, error: "Pedido não encontrado." };

  if (order.status !== "AGUARDANDO_PAGAMENTO") {
    if (["EM_CUSTODIA", "ENTREGUE", "CONCLUIDO"].includes(order.status)) {
      return {
        ok: true,
        alreadyPaid: true,
        autoDelivered: order.autoDelivered,
      };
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
  const txResult = await prisma.$transaction(async (tx) => {
    if (!order.reservedUntil) {
      const decremented = await tx.listing.updateMany({
        where: {
          id: order.listingId,
          status: "APPROVED",
          quantity: { gte: order.quantity },
        },
        data: { quantity: { decrement: order.quantity } },
      });
      if (decremented.count === 0) {
        return { paid: false as const, autoDelivered: false };
      }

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

    const currentListing = await tx.listing.findUnique({
      where: { id: order.listingId },
      select: {
        quantity: true,
        sellTogether: true,
        vaultEnabled: true,
        vaultLinksEncrypted: true,
        vaultFileUrl: true,
      },
    });

    let autoDelivered = false;
    let deliveryLinksEncrypted: string | null = null;
    let deliveryFileUrl: string | null = null;
    let deliveryNote: string | null = null;

    if (currentListing?.vaultEnabled) {
      if (currentListing.vaultLinksEncrypted) {
        const availableLinks = decryptVaultLinks(
          currentListing.vaultLinksEncrypted,
        );
        const canClaimAll =
          currentListing.sellTogether && availableLinks.length >= 1;
        const canClaimUnit =
          !currentListing.sellTogether &&
          availableLinks.length >= order.quantity;

        if (canClaimAll || canClaimUnit) {
          const claimed = currentListing.sellTogether
            ? availableLinks
            : availableLinks.slice(0, order.quantity);
          const remaining = currentListing.sellTogether
            ? []
            : availableLinks.slice(order.quantity);

          autoDelivered = true;
          deliveryLinksEncrypted = encryptVaultLinks(claimed);
          deliveryNote =
            "Entrega instantânea via Cofre Zayora: link(s) oficial(is) de transferência liberado(s) automaticamente após a confirmação do pagamento.";

          await tx.listing.update({
            where: { id: order.listingId },
            data: {
              vaultLinksEncrypted:
                remaining.length > 0 ? encryptVaultLinks(remaining) : null,
              ...(remaining.length === 0 && currentListing.quantity > 0
                ? { vaultEnabled: false }
                : {}),
            },
          });
        }
      } else if (currentListing.vaultFileUrl) {
        autoDelivered = true;
        deliveryFileUrl = currentListing.vaultFileUrl;
        deliveryNote =
          "Entrega instantânea via Cofre Zayora: arquivo oficial do ingresso liberado automaticamente após a confirmação do pagamento.";
      }
    }

    const nextStatus: OrderStatus = autoDelivered ? "ENTREGUE" : "EM_CUSTODIA";

    const updatedOrder = await tx.order.updateMany({
      where: { id: order.id, status: "AGUARDANDO_PAGAMENTO" },
      data: {
        status: nextStatus,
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
        ...(autoDelivered
          ? {
              autoDelivered: true,
              deliveredAt: now,
              deliveryLinksEncrypted,
              deliveryFileUrl,
              deliveryNote,
            }
          : {}),
      },
    });

    return {
      paid: updatedOrder.count > 0,
      autoDelivered: updatedOrder.count > 0 && autoDelivered,
    };
  });

  if (!txResult.paid) {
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

  if (txResult.autoDelivered) {
    await logOrderEvent(
      order.id,
      "ENTREGUE",
      "Cofre Zayora: ingresso liberado automaticamente ao comprador logo após a confirmação do pagamento.",
    );
    logger.info("vault.delivery.completed", {
      component: "orders",
      operation: "confirmOrderPayment",
      orderId: order.id,
      orderCode: order.code,
      listingId: order.listingId,
      boxOffice: order.event.boxOffice ?? "unknown",
      quantity: order.quantity,
      provider: params.provider,
      duration_ms: Date.now() - startedAt,
      outcome: "auto_delivered",
    });
  } else if (order.listing.vaultEnabled) {
    logger.warn("vault.delivery.fallback_manual", {
      component: "orders",
      operation: "confirmOrderPayment",
      orderId: order.id,
      orderCode: order.code,
      listingId: order.listingId,
      boxOffice: order.event.boxOffice ?? "unknown",
      quantity: order.quantity,
      duration_ms: Date.now() - startedAt,
      outcome: "fallback_to_manual_escrow",
    });
  }

  revalidateCatalog();

  if (txResult.autoDelivered) {
    await Promise.all([
      notify({
        userId: order.sellerId,
        type: "ORDER_PAID",
        title: "Ingresso vendido e entregue pelo Cofre!",
        body: `O comprador pagou e o Cofre Zayora já liberou o ingresso automaticamente (${formatBRL(recalculated.sellerPayoutCents)} líquidos em custódia para você). Nenhuma ação manual é necessária.`,
        link: `/pedidos/${order.code}`,
      }),
      notify({
        userId: order.buyerId,
        type: "ORDER_DELIVERED",
        title: "Seu ingresso já está liberado!",
        body: "Entrega instantânea pelo Cofre Zayora: abra o pedido para resgatar seu ingresso oficial e confirmar o recebimento.",
        link: `/pedidos/${order.code}`,
      }),
    ]);
  } else {
    await notify({
      userId: order.sellerId,
      type: "ORDER_PAID",
      title: "Ingresso vendido — envie agora",
      body: `O comprador pagou pelo ingresso (${formatBRL(recalculated.sellerPayoutCents)} líquidos para você). Envie pela plataforma para liberar seu pagamento.`,
      link: `/pedidos/${order.code}`,
    });
  }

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

  return { ok: true, autoDelivered: txResult.autoDelivered };
}
