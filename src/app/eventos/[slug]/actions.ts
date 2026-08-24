"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { notify } from "@/lib/notifications";
import { formatBRL, parseBRLToCents } from "@/lib/format";

export type ActionState = { error?: string; success?: string } | undefined;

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

  // O alerta também é o sinal de demanda que alimenta o gráfico de tendências.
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

  const listingId = String(formData.get("listingId"));
  const amountCents = parseBRLToCents(String(formData.get("amount") ?? ""));
  if (!amountCents) return { error: "Informe um valor válido para a proposta." };

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    include: { event: true },
  });

  if (!listing || listing.status !== "APPROVED") {
    return { error: "Este anúncio não está mais disponível." };
  }
  if (!listing.acceptsOffers) {
    return { error: "Este vendedor não aceita propostas." };
  }
  if (listing.sellerId === user.id) {
    return { error: "Você não pode fazer proposta no seu próprio anúncio." };
  }
  if (amountCents >= listing.priceCents) {
    return {
      error: `A proposta precisa ser menor que o preço anunciado (${formatBRL(listing.priceCents)}). Para pagar o valor cheio, use "Comprar".`,
    };
  }

  await prisma.offer.create({
    data: {
      listingId,
      buyerId: user.id,
      amountCents,
      message: String(formData.get("message") ?? "").trim() || null,
    },
  });

  await notify({
    userId: listing.sellerId,
    type: "OFFER",
    title: "Nova proposta no seu anúncio",
    body: `Você recebeu uma proposta de ${formatBRL(amountCents)} para ${listing.event.title}.`,
    link: "/conta/anuncios",
  });

  revalidatePath(`/eventos/${slug}`);
  return { success: "Proposta enviada. O vendedor será avisado." };
}
