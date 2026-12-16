"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { notify } from "@/lib/notifications";
import { calcOrderAmounts, checkoutReservationExpiresAt } from "@/lib/domain";
import { generateOrderCode } from "@/lib/orders";
import { checkRateLimit } from "@/lib/rate-limit";
import { formatBRL, parseBRLToCents } from "@/lib/format";

export type ActionState =
  | { error?: string; success?: string; orderCode?: string }
  | undefined;

async function requireUserOrRedirect(slug: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/entrar?next=/eventos/${slug}`);
  return user;
}

export async function addComment(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const slug = String(formData.get("slug"));
  const user = await requireUserOrRedirect(slug);

  const rl = checkRateLimit(`offer:${user.id}`, 12, 10 * 60 * 1000);
  if (!rl.allowed) {
    return { error: "Muitas propostas em sequência. Aguarde alguns minutos." };
  }

  const parsed = z
    .string()
    .trim()
    .min(2, "Escreva um comentário.")
    .max(1000, "Comentário muito longo.")
    .safeParse(formData.get("body"));

  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const event = await prisma.event.findUnique({ where: { slug } });
  if (!event) return { error: "Evento não encontrado." };

  await prisma.comment.create({
    data: { eventId: event.id, userId: user.id, body: parsed.data },
  });

  revalidatePath(`/eventos/${slug}`);
  return { success: "Comentário publicado." };
}

export async function savePriceAlert(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const slug = String(formData.get("slug"));
  const user = await requireUserOrRedirect(slug);

  const rl = checkRateLimit(`offer:${user.id}`, 12, 10 * 60 * 1000);
  if (!rl.allowed) {
    return { error: "Muitas propostas em sequência. Aguarde alguns minutos." };
  }

  const event = await prisma.event.findUnique({ where: { slug } });
  if (!event) return { error: "Evento não encontrado." };

  const rawPrice = String(formData.get("maxPrice") ?? "").trim();
  const maxPriceCents = rawPrice ? parseBRLToCents(rawPrice) : null;
  if (rawPrice && maxPriceCents === null) {
    return { error: "Informe um preço válido, por exemplo 250,00." };
  }

  const quantity = Math.min(
    10,
    Math.max(1, Number(formData.get("quantity") ?? 1) || 1),
  );

  await prisma.priceAlert.upsert({
    where: { eventId_userId: { eventId: event.id, userId: user.id } },
    update: { maxPriceCents, quantity, active: true },
    create: {
      eventId: event.id,
      userId: user.id,
      maxPriceCents,
      quantity,
    },
  });

  await prisma.interest.create({
    data: { eventId: event.id, userId: user.id },
  });

  revalidatePath(`/eventos/${slug}`);
  return {
    success: maxPriceCents
      ? `Avisaremos quando aparecer ingresso até ${formatBRL(maxPriceCents)}.`
      : "Avisaremos assim que um ingresso for anunciado.",
  };
}

export async function removePriceAlert(formData: FormData) {
  const slug = String(formData.get("slug"));
  const user = await getCurrentUser();
  if (!user) redirect(`/entrar?next=/eventos/${slug}`);

  const event = await prisma.event.findUnique({ where: { slug } });
  if (!event) return;

  await prisma.priceAlert.deleteMany({
    where: { eventId: event.id, userId: user.id },
  });
  revalidatePath(`/eventos/${slug}`);
}

export async function makeOffer(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const slug = String(formData.get("slug"));
  const user = await requireUserOrRedirect(slug);

  const rl = checkRateLimit(`offer:${user.id}`, 12, 10 * 60 * 1000);
  if (!rl.allowed) {
    return { error: "Muitas propostas em sequência. Aguarde alguns minutos." };
  }

  const listingId = String(formData.get("listingId"));
  const amountCents = parseBRLToCents(String(formData.get("amount") ?? ""));
  if (!amountCents || amountCents < 500) {
    return { error: "Informe um valor válido para a proposta (mínimo R$ 5,00)." };
  }

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    include: { event: true },
  });

  if (!listing || listing.status !== "APPROVED") {
    return { error: "Este anúncio não está mais disponível." };
  }
  if (!listing.acceptsOffers || listing.sellTogether) {
    return { error: "Este anúncio não aceita propostas." };
  }
  if (listing.sellerId === user.id) {
    return { error: "Você não pode fazer proposta no seu próprio anúncio." };
  }
  if (amountCents >= listing.priceCents) {
    return {
      error: `A proposta precisa ser menor que o preço anunciado (${formatBRL(listing.priceCents)}). Para pagar o valor cheio, use "Comprar".`,
    };
  }

  const rawQty = Math.max(1, Number(formData.get("quantity") ?? 1) || 1);
  const quantity = Math.min(listing.quantity, rawQty);
  const message = String(formData.get("message") ?? "").trim() || null;

  // Aceite automático imediato se atingir o piso configurado pelo vendedor!
  if (
    listing.autoAcceptMinCents !== null &&
    amountCents >= listing.autoAcceptMinCents
  ) {
    const amounts = calcOrderAmounts(
      amountCents,
      quantity,
      0,
      listing.absorbsBuyerFee,
    );
    const code = generateOrderCode();
    const reservedUntil = checkoutReservationExpiresAt(new Date());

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

      await tx.offer.create({
        data: {
          listingId,
          buyerId: user.id,
          quantity,
          amountCents,
          message,
          status: "ACCEPTED",
        },
      });

      const created = await tx.order.create({
        data: {
          code,
          listingId: listing.id,
          eventId: listing.eventId,
          buyerId: user.id,
          sellerId: listing.sellerId,
          quantity,
          unitPriceCents: amountCents,
          ...amounts,
          status: "AGUARDANDO_PAGAMENTO",
          reservedUntil,
        },
      });

      await tx.orderEvent.create({
        data: {
          orderId: created.id,
          type: "CRIADO",
          message: `Proposta de ${formatBRL(amountCents)} (${quantity} un.) aceita automaticamente pelo piso do vendedor. Estoque reservado por 15 minutos.`,
        },
      });

      return created;
    });

    if (!order) {
      return { error: "Este ingresso acabou de ser reservado por outro comprador." };
    }

    await Promise.all([
      notify({
        userId: user.id,
        type: "OFFER_ACCEPTED",
        title: "Proposta aceita na hora!",
        body: `${listing.event.title}: finalize o pagamento para garantir seus ingressos.`,
        link: `/pedidos/${order.code}`,
      }),
      notify({
        userId: listing.sellerId,
        type: "OFFER_ACCEPTED",
        title: "Proposta aceita automaticamente",
        body: `Uma proposta de ${formatBRL(amountCents)} (${quantity} un.) atingiu seu valor mínimo e gerou o pedido ${order.code}.`,
        link: `/pedidos/${order.code}`,
      }),
    ]);

    revalidatePath(`/eventos/${slug}`);
    return {
      success: "Proposta aceita na hora! Redirecionando para o pedido...",
      orderCode: order.code,
    };
  }

  await prisma.offer.create({
    data: {
      listingId,
      buyerId: user.id,
      quantity,
      amountCents,
      message,
    },
  });

  await notify({
    userId: listing.sellerId,
    type: "OFFER",
    title: "Nova proposta no seu anúncio",
    body: `Você recebeu uma proposta de ${formatBRL(amountCents)} por ingresso (${quantity} un.) para ${listing.event.title}.`,
    link: "/conta/anuncios",
  });

  revalidatePath(`/eventos/${slug}`);
  return { success: "Proposta enviada. O vendedor será avisado." };
}
