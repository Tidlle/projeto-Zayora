import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { confirmOrderPayment, logOrderEvent } from "@/lib/orders";
import { payments } from "@/lib/payments";
import { logger } from "@/lib/logger";
import { notify } from "@/lib/notifications";
import { formatBRL } from "@/lib/format";

function isValidWebhookToken(request: Request) {
  const secret = process.env.ASAAS_WEBHOOK_TOKEN;
  if (!secret) return false;

  const provided = request.headers.get("asaas-access-token") ?? "";
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

type AsaasWebhookPayload = {
  event?: string;
  payment?: {
    id?: string;
    billingType?: string;
    externalReference?: string;
    value?: number;
  };
  transfer?: {
    id?: string;
    failReason?: string;
  };
};

/**
 * Recebe eventos do Asaas (cobranças Pix/Cartão e transferências de saque).
 * Configure no painel do Asaas o cabeçalho `asaas-access-token` = ASAAS_WEBHOOK_TOKEN.
 */
export async function POST(request: Request) {
  if (!process.env.ASAAS_WEBHOOK_TOKEN) {
    return NextResponse.json(
      { error: "ASAAS_WEBHOOK_TOKEN não configurado." },
      { status: 503 },
    );
  }

  if (!isValidWebhookToken(request)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const payload = (await request.json().catch(() => ({}))) as AsaasWebhookPayload;
  const event = payload.event ?? "";

  if (
    (event === "PAYMENT_RECEIVED" || event === "PAYMENT_CONFIRMED") &&
    payload.payment?.id
  ) {
    const order = await prisma.order.findFirst({
      where: {
        OR: [
          { externalPaymentId: payload.payment.id },
          ...(payload.payment.externalReference
            ? [{ code: payload.payment.externalReference }]
            : []),
        ],
      },
    });

    if (order) {
      if (typeof payload.payment.value === "number") {
        const paidCents = Math.round(payload.payment.value * 100);
        if (Math.abs(paidCents - order.totalCents) > 1) {
          logger.error("asaas.payment.amount_mismatch", {
            component: "webhook",
            orderId: order.id,
            orderCode: order.code,
            expectedCents: order.totalCents,
            receivedCents: paidCents,
          });
          return NextResponse.json({ received: true });
        }
      }

      if (order.status === "CANCELADO" || order.status === "REEMBOLSADO") {
        const refundRes = await payments().refundPayment(
          payload.payment.id,
          `Estorno automático: pagamento recebido após cancelamento do pedido ${order.code}.`,
        );
        logger.error("asaas.payment.late_on_cancelled_order", {
          component: "webhook",
          orderId: order.id,
          orderCode: order.code,
          refundOk: refundRes.ok,
        });
        await logOrderEvent(
          order.id,
          "ESTORNO_TARDIO",
          refundRes.ok
            ? "Pagamento recebido após expiração da reserva. Estorno automático solicitado no Asaas."
            : `Pagamento recebido após expiração da reserva, mas o estorno automático falhou: ${refundRes.error}`,
        );
        await notify({
          userId: order.buyerId,
          type: "ORDER_REFUNDED",
          title: "Pagamento recebido após expiração",
          body: `O pagamento do pedido ${order.code} chegou após o prazo de reserva e foi encaminhado para estorno.`,
          link: `/pedidos/${order.code}`,
        });
        return NextResponse.json({ received: true });
      }

      const method =
        payload.payment.billingType === "CREDIT_CARD" ? "CARTAO" : "PIX";
      await confirmOrderPayment({
        orderId: order.id,
        method,
        provider: "ASAAS",
        externalPaymentId: payload.payment.id,
        paymentFeeCents: order.paymentFeeCents,
        totalCents: order.totalCents,
      });
    }
  }

  if (event === "TRANSFER_DONE" && payload.transfer?.id) {
    await prisma.withdrawal.updateMany({
      where: { externalTransferId: payload.transfer.id, status: "PENDENTE" },
      data: { status: "PROCESSADO", processedAt: new Date() },
    });
  }

  if (event === "TRANSFER_FAILED" && payload.transfer?.id) {
    const failed = await prisma.withdrawal.findFirst({
      where: { externalTransferId: payload.transfer.id, status: "PENDENTE" },
    });
    if (failed) {
      const refundedBalance = await prisma.$transaction(async (tx) => {
        const updated = await tx.withdrawal.updateMany({
          where: { id: failed.id, status: "PENDENTE" },
          data: {
            status: "FALHOU",
            failureReason:
              payload.transfer?.failReason ??
              "Falha ao transferir para a chave Pix informada.",
          },
        });
        if (updated.count === 0) return false;

        await tx.user.update({
          where: { id: failed.userId },
          data: { balanceCents: { increment: failed.amountCents } },
        });
        return true;
      });

      if (refundedBalance) {
        await notify({
          userId: failed.userId,
          type: "WITHDRAW",
          title: "Falha no saque via Pix",
          body: `Não conseguimos enviar ${formatBRL(failed.amountCents)} para sua chave Pix. O saldo voltou para a sua carteira.`,
          link: "/conta/carteira",
        });
      }
    }
  }

  return NextResponse.json({ received: true });
}
