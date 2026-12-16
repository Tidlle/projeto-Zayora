"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { notify } from "@/lib/notifications";
import { ai } from "@/lib/ai";
import { formatBRL } from "@/lib/format";
import { saveUpload } from "@/lib/uploads";
import { payments } from "@/lib/payments";
import { revalidateCatalog } from "@/lib/queries";
import {
  calcOrderAmounts,
  calcPaymentFeeCents,
  checkoutReservationExpiresAt,
  isSafeFileUrl,
  type OrderStatus,
} from "@/lib/domain";
import {
  confirmOrderPayment,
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

  const requestedQty = Math.max(1, Number(formData.get("quantity") ?? 1) || 1);
  const quantity = listing.sellTogether
    ? listing.quantity
    : Math.min(listing.quantity, requestedQty);

  const amounts = calcOrderAmounts(
    listing.priceCents,
    quantity,
    0,
    listing.absorbsBuyerFee,
  );
  const now = new Date();
  const reservedUntil = checkoutReservationExpiresAt(now);

  // Reserva atômica: evita que dois compradores paguem pelo mesmo ingresso.
  const order = await prisma.$transaction(async (tx) => {
    const reserved = await tx.listing.updateMany({
      where: {
        id: listing.id,
        status: "APPROVED",
        quantity: { gte: quantity },
      },
      data: { quantity: { decrement: quantity } },
    });

    if (reserved.count === 0) return null;

    const updatedListing = await tx.listing.findUnique({
      where: { id: listing.id },
      select: { quantity: true },
    });

    if (updatedListing && updatedListing.quantity === 0) {
      await tx.listing.update({
        where: { id: listing.id },
        data: { status: "SOLD" },
      });
    }

    return tx.order.create({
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
        reservedUntil,
      },
    });
  });

  if (!order) {
    redirect(`/eventos/${slug}?erro=indisponivel`);
  }

  await logOrderEvent(
    order.id,
    "CRIADO",
    `Pedido aberto para ${quantity} ingresso(s) de ${listing.event.title}. Estoque reservado por 15 minutos.`,
  );

  // O interesse de compra alimenta o gráfico de tendências do evento.
  await prisma.interest.create({
    data: { eventId: listing.eventId, userId: user.id },
  });

  revalidateCatalog();
  redirect(`/pedidos/${order.code}`);
}

export async function payOrder(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const orderId = String(formData.get("orderId"));
  const method = formData.get("method") === "CARTAO" ? "CARTAO" : "PIX";
  const loaded = await loadOrderFor(orderId, "buyer");
  if ("error" in loaded) return loaded;

  const { order, user } = loaded;
  if (order.status !== "AGUARDANDO_PAGAMENTO") {
    return { error: "Este pedido não está aguardando pagamento." };
  }

  const now = new Date();
  if (order.reservedUntil && order.reservedUntil < now) {
    await prisma.$transaction(async (tx) => {
      const expired = await tx.order.updateMany({
        where: { id: order.id, status: "AGUARDANDO_PAGAMENTO" },
        data: { status: "CANCELADO", cancelledAt: now },
      });
      if (expired.count === 0) return;
      await tx.listing.update({
        where: { id: order.listingId },
        data: {
          quantity: { increment: order.quantity },
          ...(order.listing.status === "SOLD" ? { status: "APPROVED" } : {}),
        },
      });
    });
    await logOrderEvent(
      order.id,
      "CANCELADO",
      "A reserva de 15 minutos venceu antes do pagamento.",
    );
    revalidateCatalog();
    revalidatePath(`/pedidos/${order.code}`);
    return {
      error:
        "O tempo de reserva expirou. Volte ao evento e inicie uma nova compra.",
    };
  }

  const paymentFeeCents = calcPaymentFeeCents(order.subtotalCents, method);
  const amounts = calcOrderAmounts(
    order.unitPriceCents,
    order.quantity,
    paymentFeeCents,
    order.listing.absorbsBuyerFee,
  );
  const totalCents = amounts.totalCents;

  const charge = await payments().createCharge({
    orderCode: order.code,
    description: `Ingresso(s) ${order.event.title} (${order.code})`,
    totalCents,
    method,
    buyer: {
      name: user.name,
      email: user.email,
      document: user.document,
      phone: user.phone,
    },
  });

  if (!charge.ok) return { error: charge.error };

  if (charge.status === "CONFIRMED") {
    const confirmed = await confirmOrderPayment({
      orderId: order.id,
      method,
      provider: charge.provider,
      externalPaymentId: charge.externalPaymentId,
      paymentFeeCents,
      totalCents,
    });
    if (!confirmed.ok) return { error: confirmed.error };

    revalidatePath(`/pedidos/${order.code}`);
    return {
      success: confirmed.autoDelivered
        ? "Pagamento confirmado! O Cofre Zayora já liberou seu ingresso automaticamente."
        : "Pagamento confirmado. O valor está em custódia.",
    };
  }

  // Cobrança real gerada no Asaas aguardando pagamento/webhook (30 min de janela).
  await prisma.order.update({
    where: { id: order.id },
    data: {
      paymentMethod: method,
      paymentProvider: charge.provider,
      externalPaymentId: charge.externalPaymentId,
      paymentFeeCents,
      totalCents,
      sellerPayoutCents: amounts.sellerPayoutCents,
      pixQrCode: charge.pixQrCode ?? null,
      pixCopyPaste: charge.pixCopyPaste ?? null,
      paymentUrl: charge.paymentUrl ?? null,
      reservedUntil: new Date(now.getTime() + 30 * 60 * 1000),
    },
  });

  await logOrderEvent(
    order.id,
    "COBRANCA_GERADA",
    `Cobrança de ${formatBRL(totalCents)} gerada via Asaas (${method}). Aguardando confirmação.`,
  );

  revalidatePath(`/pedidos/${order.code}`);
  return {
    success:
      method === "PIX"
        ? "QR Code Pix gerado! Após pagar no banco, clique em “Compra efetuada”."
        : "Cobrança gerada! Após pagar no Asaas, clique em “Compra efetuada”.",
  };
}

/** Verifica se a compra já foi confirmada para a plataforma e atualiza a tela do pedido. */
export async function checkPurchasePayment(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const orderId = String(formData.get("orderId"));
  const loaded = await loadOrderFor(orderId, "buyer");
  if ("error" in loaded) return loaded;

  const { order } = loaded;
  revalidatePath(`/pedidos/${order.code}`);

  if (order.status !== "AGUARDANDO_PAGAMENTO") {
    return {
      success: order.autoDelivered
        ? "Compra efetuada! O Cofre Zayora já liberou seu ingresso."
        : "Compra efetuada! O vendedor já foi avisado para transferir seu ingresso.",
    };
  }

  return {
    error:
      "Ainda aguardando a confirmação do banco. Aguarde alguns segundos após pagar e clique novamente em “Compra efetuada”.",
  };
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

  let deliveryFileUrl: string | null = null;
  const uploadedFile = formData.get("file");
  if (uploadedFile instanceof File && uploadedFile.size > 0) {
    const upload = await saveUpload(uploadedFile, "ingressos");
    if (!upload.ok) return { error: upload.error };
    deliveryFileUrl = upload.url;
  } else {
    const rawUrl = String(formData.get("fileUrl") ?? "").trim();
    if (rawUrl) {
      if (!isSafeFileUrl(rawUrl)) {
        return { error: "Informe um link HTTPS válido para o ingresso." };
      }
      deliveryFileUrl = rawUrl;
    }
  }

  await prisma.order.update({
    where: { id: order.id },
    data: {
      status: "ENTREGUE" satisfies OrderStatus,
      deliveredAt: new Date(),
      deliveryNote: note.data,
      deliveryFileUrl,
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
  if (order.status !== "ENTREGUE") {
    return {
      error: "Aguarde o vendedor registrar a entrega antes de confirmar o recebimento.",
    };
  }
  if (order.confirmedAt) {
    return {
      success: "Recebimento já confirmado! O pagamento será liberado após o evento.",
    };
  }

  const [seller, event] = await Promise.all([
    prisma.user.findUnique({
      where: { id: order.sellerId },
      select: { earlyPayoutEnabled: true },
    }),
    prisma.event.findUnique({
      where: { id: order.eventId },
      select: { date: true, title: true },
    }),
  ]);

  const now = new Date();
  const eventAlreadyHappened = Boolean(event && event.date <= now);
  const canReleaseNow = Boolean(seller?.earlyPayoutEnabled || eventAlreadyHappened);

  if (canReleaseNow) {
    await releaseEscrowToSeller(order, {
      confirmedByBuyer: true,
      timelineType: "CONCLUIDO",
      timelineMessage: `Comprador marcou como recebido. ${formatBRL(order.sellerPayoutCents)} liberados para o vendedor.`,
      sellerNotice: `${formatBRL(order.sellerPayoutCents)} foram creditados na sua carteira.`,
    });

    revalidatePath(`/pedidos/${order.code}`);
    return { success: "Recebimento confirmado! Bom evento!" };
  }

  // Regra padrão: pagamento só sai para o vendedor após o evento.
  await prisma.order.update({
    where: { id: order.id },
    data: {
      status: "ENTREGUE" satisfies OrderStatus,
      confirmedAt: now,
      ...(order.deliveredAt ? {} : { deliveredAt: now }),
    },
  });

  await logOrderEvent(
    order.id,
    "RECEBIDO_CONFIRMADO",
    "Comprador marcou o ingresso como recebido. O valor permanece retido e será liberado ao vendedor após o evento.",
  );

  await notify({
    userId: order.sellerId,
    type: "ORDER_DELIVERED",
    title: "Comprador confirmou o recebimento",
    body: `O comprador marcou o ingresso de ${event?.title ?? "seu evento"} como recebido. O valor (${formatBRL(order.sellerPayoutCents)}) será liberado na sua carteira após o evento.`,
    link: `/pedidos/${order.code}`,
  });

  revalidatePath(`/pedidos/${order.code}`);
  return {
    success:
      "Recebimento confirmado! O pagamento ao vendedor será liberado após o evento.",
  };
}

export async function cancelOrder(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const orderId = String(formData.get("orderId"));
  const loaded = await loadOrderFor(orderId, "any");
  if ("error" in loaded) return loaded;

  const { order, isBuyer, user } = loaded;
  const who = isBuyer ? "comprador" : "vendedor";

  if (order.status === "AGUARDANDO_PAGAMENTO") {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: order.id, status: "AGUARDANDO_PAGAMENTO" },
        data: { status: "CANCELADO", cancelledAt: new Date() },
      });
      if (updated.count === 0) return;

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
      `Pedido cancelado pelo ${who} antes do pagamento.`,
    );
    revalidateCatalog();
  } else if (order.status === "EM_CUSTODIA") {
    if (!isBuyer && user.role !== "ADMIN") {
      return {
        error:
          "Após o pagamento, o vendedor não pode cancelar unilateralmente. Se houver impedimento, abra uma disputa.",
      };
    }

    await refundBuyer(order, {
      timelineType: "REEMBOLSADO",
      timelineMessage: `Pedido cancelado pelo ${who}. Valor devolvido ao comprador.`,
      buyerNotice: `O pedido ${order.code} foi cancelado e o valor devolvido a você.`,
      sellerNotice: `O pedido ${order.code} foi cancelado pelo comprador e o valor devolvido.`,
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

export async function sendOrderMessage(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const orderId = String(formData.get("orderId"));
  const loaded = await loadOrderFor(orderId, "any");
  if ("error" in loaded) return loaded;

  const { order, user, isBuyer } = loaded;
  if (["CANCELADO", "REEMBOLSADO"].includes(order.status)) {
    return { error: "Não é possível enviar mensagens em um pedido encerrado." };
  }

  const parsed = z
    .string()
    .trim()
    .min(1, "Escreva uma mensagem.")
    .max(1500, "A mensagem pode ter no máximo 1500 caracteres.")
    .safeParse(formData.get("body"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  let attachmentUrl: string | null = null;
  const attachment = formData.get("attachment");
  if (attachment instanceof File && attachment.size > 0) {
    const upload = await saveUpload(attachment, "ingressos");
    if (!upload.ok) return { error: upload.error };
    attachmentUrl = upload.url;
  }

  await prisma.orderMessage.create({
    data: {
      orderId: order.id,
      senderId: user.id,
      body: parsed.data,
      attachmentUrl,
    },
  });

  const recipientId = isBuyer ? order.sellerId : order.buyerId;
  if (recipientId !== user.id) {
    await notify({
      userId: recipientId,
      type: "ORDER_MESSAGE",
      title: `Nova mensagem no pedido ${order.code}`,
      body: parsed.data.slice(0, 120),
      link: `/pedidos/${order.code}`,
    });
  }

  revalidatePath(`/pedidos/${order.code}`);
  return { success: "Mensagem enviada." };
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
