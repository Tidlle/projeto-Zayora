"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { notify, notifyMany } from "@/lib/notifications";
import { formatBRL } from "@/lib/format";
import { triggerCompetitorReactions } from "@/lib/competitor-pricing";
import { refundBuyer, releaseEscrowToSeller } from "@/lib/orders";

export async function approveListing(formData: FormData) {
  await requireAdmin();
  const listingId = String(formData.get("listingId"));

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    include: { event: true },
  });
  if (!listing || listing.status !== "PENDING") return;

  await prisma.listing.update({
    where: { id: listingId },
    data: { status: "APPROVED", moderationNote: null },
  });

  await notify({
    userId: listing.sellerId,
    type: "LISTING_APPROVED",
    title: "Anúncio aprovado",
    body: `Seu ingresso para ${listing.event.title} já está visível na plataforma.`,
    link: `/eventos/${listing.event.slug}`,
  });

  // Avisa quem tinha alerta de preço compatível.
  const alerts = await prisma.priceAlert.findMany({
    where: {
      eventId: listing.eventId,
      active: true,
      userId: { not: listing.sellerId },
      OR: [
        { maxPriceCents: null },
        { maxPriceCents: { gte: listing.priceCents } },
      ],
    },
  });

  await notifyMany(
    alerts.map((alert) => ({
      userId: alert.userId,
      type: "PRICE_ALERT",
      title: "Apareceu ingresso no seu alerta",
      body: `${listing.event.title}: ingresso por ${formatBRL(listing.priceCents)}.`,
      link: `/eventos/${listing.event.slug}`,
    })),
  );

  await triggerCompetitorReactions({
    eventId: listing.eventId,
    eventTitle: listing.event.title,
    eventSlug: listing.event.slug,
    excludeListingId: listing.id,
    excludeSellerId: listing.sellerId,
    sector: listing.sector,
    priceCents: listing.priceCents,
    moment: "PUBLISH",
  });

  revalidatePath("/admin/anuncios");
}

export async function rejectListing(formData: FormData) {
  await requireAdmin();
  const listingId = String(formData.get("listingId"));
  const reason =
    String(formData.get("reason") ?? "").trim() ||
    "O anúncio não atende aos critérios de segurança da plataforma.";

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    include: { event: true },
  });
  if (!listing || listing.status !== "PENDING") return;

  await prisma.listing.update({
    where: { id: listingId },
    data: { status: "REJECTED", moderationNote: reason },
  });

  await notify({
    userId: listing.sellerId,
    type: "LISTING_REJECTED",
    title: "Anúncio recusado",
    body: `Seu anúncio para ${listing.event.title} não foi publicado: ${reason}`,
    link: "/conta/anuncios",
  });

  revalidatePath("/admin/anuncios");
}

/** Resolve a disputa liberando o pagamento ou devolvendo o valor ao comprador. */
export async function resolveDispute(formData: FormData) {
  const admin = await requireAdmin();
  const disputeId = String(formData.get("disputeId"));
  const favor = String(formData.get("favor"));
  const resolution =
    String(formData.get("resolution") ?? "").trim() ||
    "Decisão tomada pela equipe de mediação com base nas evidências do pedido.";

  if (favor !== "comprador" && favor !== "vendedor") return;

  const dispute = await prisma.dispute.findUnique({
    where: { id: disputeId },
    include: { order: true },
  });
  if (!dispute || dispute.status.startsWith("RESOLVIDA")) return;

  const { order } = dispute;

  const timelineMessage = `Disputa resolvida a favor do ${favor} por ${admin.name}. ${resolution}`;

  if (favor === "vendedor") {
    await releaseEscrowToSeller(order, {
      timelineType: "DISPUTA_RESOLVIDA",
      timelineMessage,
      sellerNotice: `Disputa resolvida a seu favor: ${formatBRL(order.sellerPayoutCents)} foram creditados na sua carteira.`,
      buyerNotice:
        "A equipe decidiu a favor do vendedor e o pagamento foi liberado.",
    });
  } else {
    await refundBuyer(order, {
      timelineType: "DISPUTA_RESOLVIDA",
      timelineMessage,
      buyerNotice: `Disputa resolvida a seu favor: ${formatBRL(order.totalCents)} foram devolvidos a você.`,
      sellerNotice:
        "A equipe decidiu a favor do comprador e o valor foi devolvido.",
    });
  }

  await prisma.dispute.update({
    where: { id: disputeId },
    data: {
      status:
        favor === "vendedor" ? "RESOLVIDA_VENDEDOR" : "RESOLVIDA_COMPRADOR",
      resolution,
      resolvedAt: new Date(),
    },
  });

  revalidatePath("/admin/disputas");
}
