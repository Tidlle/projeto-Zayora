import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { confirmOrderPayment } from "@/lib/orders";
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
      await prisma.$transaction([
        prisma.withdrawal.update({
          where: { id: failed.id },
          data: {
            status: "FALHOU",
            failureReason:
              payload.transfer.failReason ??
              "Falha ao transferir para a chave Pix informada.",
          },
        }),
        prisma.user.update({
          where: { id: failed.userId },
          data: { balanceCents: { increment: failed.amountCents } },
        }),
      ]);

      await notify({
        userId: failed.userId,
        type: "WITHDRAW",
        title: "Falha no saque via Pix",
        body: `Não conseguimos enviar ${formatBRL(failed.amountCents)} para sua chave Pix. O saldo voltou para a sua carteira.`,
        link: "/conta/carteira",
      });
    }
  }

  return NextResponse.json({ received: true });
}
