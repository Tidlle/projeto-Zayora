"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { notify } from "@/lib/notifications";
import { ai } from "@/lib/ai";
import { formatBRL } from "@/lib/format";
import { calcOrderAmounts, type OrderStatus } from "@/lib/domain";
import {
  generateOrderCode,
  logOrderEvent,
  refundBuyer,
  releaseEscrowToSeller,
} from "@/lib/orders";

export type ActionState = { error?: string; success?: string } | undefined;

/** Carrega o pedido garantindo que o usuário logado é parte dele. */
async function loadOrderFor(orderId: string, role: "buyer" | "seller" | "any") {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar");

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { listing: true, event: true },
  });
  if (!order) return { error: "Pedido não encontrado." } as const;

  const isBuyer = order.buyerId === user.id;
  const isSeller = order.sellerId === user.id;
  const allowed =
    role === "any" ? isBuyer || isSeller : role === "buyer" ? isBuyer : isSeller;

  if (!allowed && user.role !== "ADMIN") {
    return { error: "Você não tem acesso a este pedido." } as const;
  }

  return { user, order, isBuyer, isSeller } as const;
}

export async function startPurchase(formData: FormData) {
  const user = await getCurrentUser();
  const listingId = String(formData.get("listingId"));
  const slug = String(formData.get("slug") ?? "");

  if (!user) redirect(`/entrar?next=/eventos/${slug}`);

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    include: { event: true },
  });

  if (!listing || listing.status !== "APPROVED") {
    redirect(`/eventos/${slug}?erro=indisponivel`);
  }
  if (listing.sellerId === user.id) {
    redirect(`/eventos/${slug}?erro=proprio-anuncio`);
  }

  const quantity = Math.min(
    listing.quantity,
    Math.max(1, Number(formData.get("quantity") ?? 1) || 1),
  );

  const amounts = calcOrderAmounts(listing.priceCents, quantity);

  const order = await prisma.order.create({
    data: {
      code: generateOrderCode(),
      listingId: listing.id,
      eventId: listing.eventId,
      buyerId: user.id,
      sellerId: listing.sellerId,
      quantity,
      unitPriceCents: listing.priceCents,
      ...amounts,
      status: "AGUARDANDO_PAGAMENTO",
    },
  });

  await logOrderEvent(
    order.id,
    "CRIADO",
    `Pedido aberto para ${quantity} ingresso(s) de ${listing.event.title}.`,
  );

  // O interesse de compra alimenta o gráfico de tendências do evento.
  await prisma.interest.create({
    data: { eventId: listing.eventId, userId: user.id },
  });

  redirect(`/pedidos/${order.code}`);
}

export async function payOrder(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const orderId = String(formData.get("orderId"));
  const method = String(formData.get("method") ?? "PIX");
  const loaded = await loadOrderFor(orderId, "buyer");
  if ("error" in loaded) return loaded;

  const { order } = loaded;
  if (order.status !== "AGUARDANDO_PAGAMENTO") {
    return { error: "Este pedido não está aguardando pagamento." };
  }

  const listing = await prisma.listing.findUnique({
    where: { id: order.listingId },
  });
  if (!listing || listing.quantity < order.quantity) {
    return { error: "O vendedor não tem mais essa quantidade disponível." };
  }

  const remaining = listing.quantity - order.quantity;

  await prisma.$transaction([
    prisma.order.update({
      where: { id: order.id },
      data: {
        status: "EM_CUSTODIA" satisfies OrderStatus,
        paymentMethod: method,
        paidAt: new Date(),
      },
    }),
    prisma.listing.update({
      where: { id: listing.id },
      data: {
        quantity: remaining,
        status: remaining === 0 ? "SOLD" : "APPROVED",
      },
    }),
  ]);

  await logOrderEvent(
    order.id,
    "PAGO",
    `Pagamento de ${formatBRL(order.totalCents)} confirmado via ${method}. Valor retido em custódia.`,
  );

  await notify({
    userId: order.sellerId,
    type: "ORDER_PAID",
    title: "Ingresso vendido — envie agora",
    body: `O comprador pagou ${formatBRL(order.totalCents)}. Envie o ingresso pela plataforma para liberar seu pagamento.`,
    link: `/pedidos/${order.code}`,
  });

  revalidatePath(`/pedidos/${order.code}`);
  return { success: "Pagamento confirmado. O valor está em custódia." };
}

export async function markDelivered(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const orderId = String(formData.get("orderId"));
  const loaded = await loadOrderFor(orderId, "seller");
  if ("error" in loaded) return loaded;

  const { order } = loaded;
  if (order.status !== "EM_CUSTODIA") {
    return {
      error: "Só é possível registrar a entrega de um pedido em custódia.",
    };
  }

  const note = z
    .string()
    .trim()
    .min(5, "Descreva como você enviou o ingresso.")
    .safeParse(formData.get("note"));
  if (!note.success) return { error: note.error.issues[0].message };

  await prisma.order.update({
    where: { id: order.id },
    data: {
      status: "ENTREGUE" satisfies OrderStatus,
      deliveredAt: new Date(),
      deliveryNote: note.data,
      deliveryFileUrl: String(formData.get("fileUrl") ?? "").trim() || null,
    },
  });

  await logOrderEvent(
    order.id,
    "ENTREGUE",
    `Vendedor registrou a entrega: ${note.data}`,
  );

  await notify({
    userId: order.buyerId,
    type: "ORDER_DELIVERED",
    title: "Seu ingresso foi enviado",
    body: "Confira o ingresso e confirme o recebimento para liberar o pagamento ao vendedor.",
    link: `/pedidos/${order.code}`,
  });

  revalidatePath(`/pedidos/${order.code}`);
  return { success: "Entrega registrada. Aguardando confirmação do comprador." };
}

export async function confirmReceipt(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const orderId = String(formData.get("orderId"));
  const loaded = await loadOrderFor(orderId, "buyer");
  if ("error" in loaded) return loaded;

  const { order } = loaded;
  if (order.status !== "ENTREGUE" && order.status !== "EM_CUSTODIA") {
    return { error: "Este pedido não pode ser confirmado agora." };
  }

  await releaseEscrowToSeller(order, {
    confirmedByBuyer: true,
    timelineType: "CONCLUIDO",
    timelineMessage: `Comprador confirmou o recebimento. ${formatBRL(order.sellerPayoutCents)} liberados para o vendedor.`,
    sellerNotice: `${formatBRL(order.sellerPayoutCents)} foram creditados na sua carteira.`,
  });

  revalidatePath(`/pedidos/${order.code}`);
  return { success: "Recebimento confirmado. Bom evento!" };
}

export async function cancelOrder(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const orderId = String(formData.get("orderId"));
  const loaded = await loadOrderFor(orderId, "any");
  if ("error" in loaded) return loaded;

  const { order, isBuyer } = loaded;
  const who = isBuyer ? "comprador" : "vendedor";

  if (order.status === "AGUARDANDO_PAGAMENTO") {
    await prisma.order.update({
      where: { id: order.id },
      data: { status: "CANCELADO", cancelledAt: new Date() },
    });
    await logOrderEvent(
      order.id,
      "CANCELADO",
      `Pedido cancelado pelo ${who} antes do pagamento.`,
    );
  } else if (order.status === "EM_CUSTODIA") {
    await refundBuyer(order, {
      timelineType: "REEMBOLSADO",
      timelineMessage: `Pedido cancelado pelo ${who}. Valor devolvido ao comprador.`,
      buyerNotice: `O pedido ${order.code} foi cancelado e o valor devolvido a você.`,
      sellerNotice: `O pedido ${order.code} foi cancelado e o valor devolvido ao comprador.`,
    });
  } else {
    return {
      error:
        "Neste estágio o cancelamento precisa passar por uma disputa para proteger os dois lados.",
    };
  }

  revalidatePath(`/pedidos/${order.code}`);
  return { success: "Pedido cancelado." };
}

export async function openDispute(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const orderId = String(formData.get("orderId"));
  const loaded = await loadOrderFor(orderId, "any");
  if ("error" in loaded) return loaded;

  const { order, user } = loaded;
  if (!["EM_CUSTODIA", "ENTREGUE"].includes(order.status)) {
    return { error: "Só é possível abrir disputa de um pedido em andamento." };
  }
  if (await prisma.dispute.findUnique({ where: { orderId: order.id } })) {
    return { error: "Já existe uma disputa aberta para este pedido." };
  }

  const parsed = z
    .object({
      reason: z.string().min(1),
      description: z
        .string()
        .trim()
        .min(20, "Descreva o problema com pelo menos 20 caracteres."),
    })
    .safeParse({
      reason: formData.get("reason"),
      description: formData.get("description"),
    });

  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const summary = await ai().summarizeDispute({
    reason: parsed.data.reason,
    description: parsed.data.description,
    orderStatus: order.status,
    deliveryNote: order.deliveryNote,
  });

  await prisma.$transaction([
    prisma.dispute.create({
      data: {
        orderId: order.id,
        openedById: user.id,
        reason: parsed.data.reason,
        description: parsed.data.description,
        aiSummary: `${summary.summary}\n\n${summary.points.join("\n")}\n\nSugestão automática: ${summary.suggestedOutcome}`,
      },
    }),
    prisma.order.update({
      where: { id: order.id },
      data: { status: "EM_DISPUTA" satisfies OrderStatus },
    }),
  ]);

  await logOrderEvent(
    order.id,
    "DISPUTA",
    "Disputa aberta. A equipe de mediação vai analisar as evidências.",
  );

  await notify({
    userId: order.buyerId === user.id ? order.sellerId : order.buyerId,
    type: "DISPUTE",
    title: "Disputa aberta no pedido",
    body: `O pedido ${order.code} entrou em disputa. Nossa equipe entrará em contato.`,
    link: `/pedidos/${order.code}`,
  });

  revalidatePath(`/pedidos/${order.code}`);
  return { success: "Disputa aberta. Nossa equipe vai analisar o caso." };
}
