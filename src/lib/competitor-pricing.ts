import "server-only";

import { prisma } from "@/lib/prisma";
import { notify, notifyMany } from "@/lib/notifications";
import { formatBRL } from "@/lib/format";
import { matchesPriceAlert } from "@/lib/domain";

export type CompetitorRule =
  | "OFF"
  | "NOTIFY_ON_PUBLISH"
  | "UNDERCUT_ON_PUBLISH"
  | "NOTIFY_ON_SALE"
  | "UNDERCUT_ON_SALE";

/**
 * Executa as regras automáticas de concorrência configuradas pelos vendedores:
 * - Quando um ingresso similar é publicado (PUBLISH) ou vendido (SALE) por valor menor,
 *   avisa os concorrentes ou reduz automaticamente o preço em R$ 1,00 (respeitando minPriceCents).
 */
export async function triggerCompetitorReactions(params: {
  eventId: string;
  eventTitle: string;
  eventSlug: string;
  excludeListingId: string;
  excludeSellerId: string;
  sector: string | null;
  priceCents: number;
  moment: "PUBLISH" | "SALE";
}) {
  const notifyRule: CompetitorRule =
    params.moment === "PUBLISH" ? "NOTIFY_ON_PUBLISH" : "NOTIFY_ON_SALE";
  const undercutRule: CompetitorRule =
    params.moment === "PUBLISH" ? "UNDERCUT_ON_PUBLISH" : "UNDERCUT_ON_SALE";

  const competitors = await prisma.listing.findMany({
    where: {
      eventId: params.eventId,
      status: "APPROVED",
      id: { not: params.excludeListingId },
      sellerId: { not: params.excludeSellerId },
      priceCents: { gt: params.priceCents },
      competitorRule: { in: [notifyRule, undercutRule] },
      ...(params.sector ? { sector: params.sector } : {}),
    },
  });

  for (const item of competitors) {
    if (item.competitorRule === notifyRule) {
      await notify({
        userId: item.sellerId,
        type: "COMPETITOR_ALERT",
        title: "Concorrente mais barato no evento",
        body:
          params.moment === "PUBLISH"
            ? `Um ingresso de ${params.eventTitle} foi anunciado por ${formatBRL(params.priceCents)} (o seu está em ${formatBRL(item.priceCents)}).`
            : `Um ingresso de ${params.eventTitle} acabou de ser vendido por ${formatBRL(params.priceCents)} (o seu está em ${formatBRL(item.priceCents)}).`,
        link: "/conta/anuncios",
      });
      continue;
    }

    if (item.competitorRule === undercutRule) {
      const floor = Math.max(500, item.minPriceCents ?? item.priceCents);
      const desired = params.priceCents - 100; // R$ 1,00 abaixo
      const nextPrice = Math.max(floor, desired);

      if (nextPrice >= item.priceCents) {
        await notify({
          userId: item.sellerId,
          type: "COMPETITOR_ALERT",
          title: "Concorrente abaixo do seu limite mínimo",
          body: `Apareceu ingresso de ${params.eventTitle} por ${formatBRL(params.priceCents)}, abaixo do seu piso mínimo (${formatBRL(floor)}). Mantivemos seu anúncio em ${formatBRL(item.priceCents)}.`,
          link: "/conta/anuncios",
        });
        continue;
      }

      const prevRef =
        item.previousPriceCents && item.previousPriceCents > item.priceCents
          ? item.previousPriceCents
          : item.priceCents;

      await prisma.listing.update({
        where: { id: item.id },
        data: {
          priceCents: nextPrice,
          previousPriceCents: prevRef,
        },
      });

      await notify({
        userId: item.sellerId,
        type: "COMPETITOR_ALERT",
        title: "Seu preço foi ajustado automaticamente",
        body: `Para manter seu ingresso de ${params.eventTitle} competitivo, ajustamos de ${formatBRL(item.priceCents)} para ${formatBRL(nextPrice)} (respeitando seu mínimo de ${formatBRL(floor)}).`,
        link: "/conta/anuncios",
      });

      const rawAlerts = await prisma.priceAlert.findMany({
        where: {
          eventId: params.eventId,
          active: true,
          userId: { not: item.sellerId },
          maxPriceCents: { gte: nextPrice, lt: item.priceCents },
        },
      });
      const alerts = rawAlerts.filter((a) => matchesPriceAlert(a, item));
      if (alerts.length) {
        await notifyMany(
          alerts.map((a) => ({
            userId: a.userId,
            type: "PRICE_ALERT",
            title: "Preço baixou no seu alerta!",
            body: `${params.eventTitle}: ingresso caiu para ${formatBRL(nextPrice)}.`,
            link: `/eventos/${params.eventSlug}`,
          })),
        );
      }
    }
  }
}
