"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { notify } from "@/lib/notifications";
import { formatBRL } from "@/lib/format";
import { calcOrderAmounts } from "@/lib/domain";
import { generateOrderCode } from "@/lib/orders";

export type AccountState = { error?: string; success?: string } | undefined;

/** Aceitar uma proposta cria o pedido já no valor negociado. */
export async function acceptOffer(formData: FormData) {
  const user = await requireUser();
  const offerId = String(formData.get("offerId"));

  const offer = await prisma.offer.findUnique({
    where: { id: offerId },
    include: { listing: { include: { event: true } } },
  });

  if (!offer || offer.status !== "PENDING") return;
  if (offer.listing.sellerId !== user.id) return;
  if (offer.listing.status !== "APPROVED" || offer.listing.quantity < 1) return;

  const amounts = calcOrderAmounts(offer.amountCents, 1);

  const order = await prisma.order.create({
    data: {
      code: generateOrderCode(),
      listingId: offer.listingId,
      eventId: offer.listing.eventId,
      buyerId: offer.buyerId,
      sellerId: user.id,
      quantity: 1,
      unitPriceCents: offer.amountCents,
      ...amounts,
      status: "AGUARDANDO_PAGAMENTO",
    },
  });

  await prisma.$transaction([
    prisma.offer.update({
      where: { id: offerId },
      data: { status: "ACCEPTED" },
    }),
    prisma.orderEvent.create({
      data: {
        orderId: order.id,
        type: "CRIADO",
        message: `Proposta de ${formatBRL(offer.amountCents)} aceita pelo vendedor.`,
      },
    }),
  ]);

  await notify({
    userId: offer.buyerId,
    type: "OFFER_ACCEPTED",
    title: "Sua proposta foi aceita",
    body: `${offer.listing.event.title}: finalize o pagamento de ${formatBRL(amounts.totalCents)} para garantir o ingresso.`,
    link: `/pedidos/${order.code}`,
  });

  revalidatePath("/conta/anuncios");
}

export async function rejectOffer(formData: FormData) {
  const user = await requireUser();
  const offerId = String(formData.get("offerId"));

  const offer = await prisma.offer.findUnique({
    where: { id: offerId },
    include: { listing: { include: { event: true } } },
  });

  if (!offer || offer.status !== "PENDING") return;
  if (offer.listing.sellerId !== user.id) return;

  await prisma.offer.update({
    where: { id: offerId },
    data: { status: "REJECTED" },
  });

  await notify({
    userId: offer.buyerId,
    type: "OFFER_REJECTED",
    title: "Proposta recusada",
    body: `O vendedor recusou sua proposta para ${offer.listing.event.title}.`,
    link: `/eventos/${offer.listing.event.slug}`,
  });

  revalidatePath("/conta/anuncios");
}

export async function cancelListing(formData: FormData) {
  const user = await requireUser();
  const listingId = String(formData.get("listingId"));

  const listing = await prisma.listing.findUnique({ where: { id: listingId } });
  if (!listing || listing.sellerId !== user.id) return;
  if (!["PENDING", "APPROVED"].includes(listing.status)) return;

  const openOrders = await prisma.order.count({
    where: {
      listingId,
      status: { in: ["AGUARDANDO_PAGAMENTO", "EM_CUSTODIA", "ENTREGUE"] },
    },
  });
  if (openOrders > 0) return;

  await prisma.listing.update({
    where: { id: listingId },
    data: { status: "CANCELLED" },
  });

  revalidatePath("/conta/anuncios");
}

export async function updateProfile(
  _state: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const user = await requireUser();

  const parsed = z
    .object({
      name: z.string().trim().min(3, "Informe seu nome completo."),
      phone: z.string().trim().max(20).optional(),
      pixKey: z.string().trim().max(120).optional(),
      bio: z.string().trim().max(300).optional(),
    })
    .safeParse({
      name: formData.get("name"),
      phone: formData.get("phone") || undefined,
      pixKey: formData.get("pixKey") || undefined,
      bio: formData.get("bio") || undefined,
    });

  if (!parsed.success) return { error: parsed.error.issues[0].message };

  await prisma.user.update({
    where: { id: user.id },
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone ?? null,
      pixKey: parsed.data.pixKey ?? null,
      bio: parsed.data.bio ?? null,
    },
  });

  revalidatePath("/conta");
  return { success: "Perfil atualizado." };
}

export async function markAllRead() {
  const user = await requireUser();
  await prisma.notification.updateMany({
    where: { userId: user.id, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/conta/notificacoes");
}

export async function requestWithdraw(
  _state: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const user = await requireUser();

  if (!user.pixKey) {
    return {
      error: "Cadastre sua chave Pix no perfil antes de solicitar o saque.",
    };
  }
  if (user.balanceCents <= 0) {
    return { error: "Você não tem saldo disponível para saque." };
  }

  const amount = user.balanceCents;

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { balanceCents: 0 },
    }),
    prisma.notification.create({
      data: {
        userId: user.id,
        type: "WITHDRAW",
        title: "Saque solicitado",
        body: `${formatBRL(amount)} serão enviados para a chave Pix ${user.pixKey}. (Simulação — nenhum valor real é transferido.)`,
        link: "/conta/carteira",
      },
    }),
  ]);

  // formData fica disponível para uma futura escolha de valor parcial.
  void formData;

  revalidatePath("/conta/carteira");
  return { success: `Saque de ${formatBRL(amount)} solicitado.` };
}

export async function goToOrder(formData: FormData) {
  redirect(`/pedidos/${String(formData.get("code"))}`);
}
