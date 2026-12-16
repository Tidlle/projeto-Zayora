"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ai } from "@/lib/ai";
import { notifyMany } from "@/lib/notifications";
import {
  triggerCompetitorReactions,
  type CompetitorRule,
} from "@/lib/competitor-pricing";
import { daysUntil, formatBRL, parseBRLToCents } from "@/lib/format";
import { getVaultPolicyForEvent } from "@/lib/box-offices";
import { logger } from "@/lib/logger";
import { saveUpload } from "@/lib/uploads";
import { encryptVaultLinks, validateVaultTransferLinks } from "@/lib/vault";
import { revalidateCatalog } from "@/lib/queries";
import {
  DEFAULT_EVENT_SECTORS,
  DEFAULT_TICKET_CATEGORIES,
  DELIVERY_METHODS,
  matchAllowedEventOption,
  matchesPriceAlert,
  parseEventStringList,
  type DeliveryMethod,
} from "@/lib/domain";

export type ListingState = { error?: string; success?: string } | undefined;

const UNAVAILABLE_EVENT_ERROR =
  "Selecione um evento disponível cadastrado na plataforma.";

const VALID_COMPETITOR_RULES: CompetitorRule[] = [
  "OFF",
  "NOTIFY_ON_PUBLISH",
  "UNDERCUT_ON_PUBLISH",
  "NOTIFY_ON_SALE",
  "UNDERCUT_ON_SALE",
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const saoPauloIsoFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function toSaoPauloIsoDate(date: Date): string {
  return saoPauloIsoFormatter.format(date);
}

function parseDatesList(raw: FormDataEntryValue | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(String(raw));
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed
          .map((d) => String(d).trim())
          .filter((d) => ISO_DATE_RE.test(d)),
      ),
    ).sort();
  } catch {
    return [];
  }
}

function getAllowedEventDates(date: Date, extraDatesRaw: string | null): string[] {
  const primaryIso = toSaoPauloIsoDate(date);
  let extra: string[] = [];
  if (extraDatesRaw) {
    try {
      const parsed = JSON.parse(extraDatesRaw);
      if (Array.isArray(parsed)) {
        extra = parsed
          .map((d) => String(d).trim())
          .filter((d) => ISO_DATE_RE.test(d));
      }
    } catch {
      extra = [];
    }
  }
  return Array.from(new Set([primaryIso, ...extra])).sort();
}

async function resolveEventAndDates(formData: FormData) {
  const existingId = String(formData.get("eventId") ?? "").trim();
  if (!existingId) {
    throw new Error(UNAVAILABLE_EVENT_ERROR);
  }

  const event = await prisma.event.findUnique({ where: { id: existingId } });
  if (!event || event.status !== "PUBLISHED") {
    throw new Error(UNAVAILABLE_EVENT_ERROR);
  }

  const allowedDates = getAllowedEventDates(event.date, event.extraDates);
  const submittedSelectedDates = parseDatesList(
    formData.get("selectedDates"),
  ).filter((d) => allowedDates.includes(d));

  const finalDates = submittedSelectedDates.length
    ? submittedSelectedDates
    : [toSaoPauloIsoDate(event.date)];

  return { event, selectedDates: finalDates };
}

export async function createListing(
  _state: ListingState,
  formData: FormData,
): Promise<ListingState> {
  const user = await requireUser("/entrar?next=/anunciar");

  if (!user.verified || !user.document || !user.phone) {
    return {
      error:
        "Confirme seu CPF e WhatsApp logo acima para publicar seu ingresso com segurança.",
    };
  }

  let resolvedEvent: Awaited<ReturnType<typeof resolveEventAndDates>>["event"];
  let selectedDates: string[];
  try {
    const resolved = await resolveEventAndDates(formData);
    resolvedEvent = resolved.event;
    selectedDates = resolved.selectedDates;
  } catch (error) {
    return { error: (error as Error).message };
  }

  const eventId = resolvedEvent.id;

  const priceCents = parseBRLToCents(String(formData.get("price") ?? ""));
  if (!priceCents || priceCents < 500) {
    return { error: "Informe um preço válido (mínimo R$ 5,00)." };
  }

  const quantity = Math.min(
    20,
    Math.max(1, Number(formData.get("quantity") ?? 1) || 1),
  );

  const allowedSectors = parseEventStringList(
    resolvedEvent.sectors,
    DEFAULT_EVENT_SECTORS,
  );
  const rawSector = String(formData.get("sector") ?? "").trim().slice(0, 50);
  const sector = matchAllowedEventOption(rawSector, allowedSectors);
  if (!sector) {
    return {
      error: "Selecione um tipo de ingresso / setor disponível neste evento.",
    };
  }

  const allowedCategories = parseEventStringList(
    resolvedEvent.ticketCategories,
    DEFAULT_TICKET_CATEGORIES.map((c) => c.value),
  );
  const rawTicketType = String(formData.get("ticketType") ?? "")
    .trim()
    .slice(0, 50);
  const ticketType = matchAllowedEventOption(rawTicketType, allowedCategories);
  if (!ticketType) {
    return {
      error: "Selecione uma categoria de ingresso disponível neste evento.",
    };
  }

  const rawDelivery = String(formData.get("deliveryMethod") ?? "TRANSFERENCIA");
  const deliveryMethod: DeliveryMethod = DELIVERY_METHODS.some(
    (m) => m.value === rawDelivery,
  )
    ? (rawDelivery as DeliveryMethod)
    : "TRANSFERENCIA";

  const sellTogether = quantity > 1 && formData.get("sellTogether") === "on";
  // Igual ao modelo de referência: lote fechado desabilita negociação unitária.
  const acceptsOffers = !sellTogether && formData.get("acceptsOffers") === "on";

  let autoAcceptMinCents: number | null = null;
  const rawAutoAccept = String(formData.get("autoAcceptMin") ?? "").trim();
  if (acceptsOffers && rawAutoAccept) {
    const parsedAuto = parseBRLToCents(rawAutoAccept);
    if (!parsedAuto || parsedAuto < 500 || parsedAuto >= priceCents) {
      return {
        error:
          "O valor de aceite automático precisa ser de pelo menos R$ 5,00 e menor que o preço do anúncio.",
      };
    }
    autoAcceptMinCents = parsedAuto;
  }

  const rawRule = String(formData.get("competitorRule") ?? "OFF") as CompetitorRule;
  const competitorRule: CompetitorRule = VALID_COMPETITOR_RULES.includes(rawRule)
    ? rawRule
    : "OFF";

  let minPriceCents: number | null = null;
  if (competitorRule.startsWith("UNDERCUT_")) {
    const parsedMin = parseBRLToCents(String(formData.get("minPrice") ?? ""));
    if (!parsedMin || parsedMin < 500 || parsedMin >= priceCents) {
      return {
        error:
          "Para baixar o preço automaticamente, informe um preço mínimo válido e menor que o valor anunciado.",
      };
    }
    minPriceCents = parsedMin;
  }

  const absorbsBuyerFee = formData.get("absorbsBuyerFee") === "on";
  if (absorbsBuyerFee && priceCents < 1000) {
    return {
      error:
        'Para ativar o selo "Sem taxa", o preço do ingresso precisa ser de no mínimo R$ 10,00.',
    };
  }

  let originalPriceCents: number | null = null;
  const rawOriginal = String(formData.get("originalPrice") ?? "").trim();
  if (rawOriginal) {
    const parsedOrig = parseBRLToCents(rawOriginal);
    if (!parsedOrig || parsedOrig <= 0) {
      return { error: "Informe um valor original válido ou deixe em branco." };
    }
    originalPriceCents = parsedOrig;
  }

  let proofUrl: string | null = null;
  const proof = formData.get("proof");
  if (proof instanceof File && proof.size > 0) {
    const upload = await saveUpload(proof, "comprovantes");
    if (!upload.ok) return { error: upload.error };
    proofUrl = upload.url;
  }

  const event = resolvedEvent;
  const [marketListings, completedSales] = await Promise.all([
    prisma.listing.findMany({
      where: { eventId, status: "APPROVED" },
      select: { priceCents: true },
    }),
    prisma.order.count({ where: { sellerId: user.id, status: "CONCLUIDO" } }),
  ]);

  const wantsVault = formData.get("vaultEnabled") === "on";
  let vaultEnabled = false;
  let vaultLinksEncrypted: string | null = null;
  let vaultFileUrl: string | null = null;
  let storedVaultKind: "LINK" | "FILE" | null = null;

  if (wantsVault) {
    const vaultPolicy = getVaultPolicyForEvent(event.boxOffice, deliveryMethod);
    if (!vaultPolicy.supported) {
      logger.info("vault.deposit.rejected", {
        component: "anunciar",
        operation: "createListing",
        userId: user.id,
        eventId,
        boxOffice: event.boxOffice ?? "none",
        deliveryMethod,
        outcome: "unsupported_box_office",
      });
      return {
        error:
          vaultPolicy.alternativeMethodHint ??
          "Esta bilheteria não suporta o Cofre Automático. Desative o cofre para anunciar com entrega tradicional.",
      };
    }

    if (vaultPolicy.kind === "LINK") {
      const rawLinks = formData
        .getAll("vaultLinks")
        .map((entry) => String(entry));
      const validated = validateVaultTransferLinks({
        rawLinks,
        quantity,
        sellTogether,
        allowedDomains: vaultPolicy.allowedDomains,
        boxOfficeName: vaultPolicy.boxOfficeName,
      });

      if (!validated.ok) {
        logger.info("vault.deposit.rejected", {
          component: "anunciar",
          operation: "createListing",
          userId: user.id,
          eventId,
          boxOffice: vaultPolicy.boxOfficeName,
          vaultKind: "LINK",
          quantity,
          sellTogether,
          outcome: "invalid_links",
        });
        return { error: validated.error };
      }

      vaultLinksEncrypted = encryptVaultLinks(validated.links);
      vaultEnabled = true;
      storedVaultKind = "LINK";
    } else {
      if (quantity > 1 && !sellTogether) {
        return {
          error:
            'Para usar o Cofre Automático com arquivo PDF em mais de 1 ingresso, ative "Somente vender todos juntos" ou anuncie cada ingresso separadamente.',
        };
      }

      const vaultFile = formData.get("vaultFile");
      if (!(vaultFile instanceof File) || vaultFile.size === 0) {
        return {
          error:
            "Anexe o arquivo oficial do ingresso (PDF ou imagem) para ativar o Cofre Automático.",
        };
      }

      const uploadedVault = await saveUpload(vaultFile, "ingressos");
      if (!uploadedVault.ok) return { error: uploadedVault.error };

      vaultFileUrl = uploadedVault.url;
      vaultEnabled = true;
      storedVaultKind = "FILE";
    }
  }

  const daysUntilEvent = daysUntil(event.date);
  const marketPricesCents = marketListings.map((item) => item.priceCents);

  const [risk, fair] = await Promise.all([
    ai().assessListingRisk({
      priceCents,
      originalPriceCents,
      marketPricesCents,
      sellerAccountAgeDays: Math.floor(
        (Date.now() - user.createdAt.getTime()) / 86_400_000,
      ),
      sellerCompletedSales: completedSales,
      hasProof: Boolean(proofUrl || vaultEnabled),
      daysUntilEvent,
    }),
    ai().estimateFairPrice({
      eventTitle: event.title,
      ticketType: `${sector} (${ticketType})`,
      daysUntilEvent,
      marketPricesCents,
      askingPriceCents: priceCents,
    }),
  ]);

  const listing = await prisma.listing.create({
    data: {
      eventId,
      sellerId: user.id,
      quantity,
      priceCents,
      originalPriceCents,
      ticketType,
      sector,
      eventDates: JSON.stringify(selectedDates),
      acceptsOffers,
      autoAcceptMinCents,
      sellTogether,
      absorbsBuyerFee,
      competitorRule,
      minPriceCents,
      deliveryMethod,
      vaultEnabled,
      vaultLinksEncrypted,
      vaultFileUrl,
      proofUrl,
      notes: String(formData.get("notes") ?? "").trim() || null,
      status: risk.level === "alto" ? "PENDING" : "APPROVED",
      aiRiskScore: risk.score,
      aiRiskReason: risk.reasons.join(" · "),
      aiFairPriceCents: fair.fairPriceCents,
    },
  });

  if (vaultEnabled && storedVaultKind) {
    logger.info("vault.deposit.stored", {
      component: "anunciar",
      operation: "createListing",
      listingId: listing.id,
      eventId,
      boxOffice: event.boxOffice ?? "none",
      vaultKind: storedVaultKind,
      quantity,
      sellTogether,
      status: listing.status,
      outcome: "stored",
    });
  }

  if (listing.status === "APPROVED") {
    const rawAlerts = await prisma.priceAlert.findMany({
      where: {
        eventId,
        active: true,
        userId: { not: user.id },
        OR: [{ maxPriceCents: null }, { maxPriceCents: { gte: priceCents } }],
      },
    });
    const alerts = rawAlerts.filter((alert) =>
      matchesPriceAlert(alert, {
        sector: listing.sector,
        ticketType: listing.ticketType,
        deliveryMethod: listing.deliveryMethod,
        eventDates: listing.eventDates,
        quantity: listing.quantity,
      }),
    );

    if (alerts.length) {
      await notifyMany(
        alerts.map((alert) => ({
          userId: alert.userId,
          type: "PRICE_ALERT",
          title: "Apareceu ingresso no seu alerta",
          body: `${event.title}: ingresso (${sector}) por ${formatBRL(priceCents)}.`,
          link: `/eventos/${event.slug}`,
        })),
      );
    }

    await triggerCompetitorReactions({
      eventId,
      eventTitle: event.title,
      eventSlug: event.slug,
      excludeListingId: listing.id,
      excludeSellerId: user.id,
      sector,
      priceCents,
      moment: "PUBLISH",
    });
  }

  revalidateCatalog();

  redirect(
    listing.status === "APPROVED"
      ? `/eventos/${event.slug}?anuncio=publicado`
      : "/conta/anuncios?anuncio=em-analise",
  );
}

export async function createWantedAlert(
  _state: ListingState,
  formData: FormData,
): Promise<ListingState> {
  const user = await requireUser("/entrar?next=/anunciar");

  const eventId = String(formData.get("eventId") ?? "").trim();
  if (!eventId) return { error: UNAVAILABLE_EVENT_ERROR };

  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event || event.status !== "PUBLISHED") {
    return { error: UNAVAILABLE_EVENT_ERROR };
  }

  const rawPrice = String(formData.get("maxPrice") ?? "").trim();
  const maxPriceCents = rawPrice ? parseBRLToCents(rawPrice) : null;
  if (rawPrice && maxPriceCents === null) {
    return { error: "Informe um preço válido, por exemplo 250,00." };
  }

  const quantity = Math.min(
    20,
    Math.max(1, Number(formData.get("quantity") ?? 1) || 1),
  );

  const allowedDates = getAllowedEventDates(event.date, event.extraDates);
  const selectedDates = parseDatesList(formData.get("selectedDates")).filter(
    (d) => allowedDates.includes(d),
  );
  const eventDatesJson = selectedDates.length
    ? JSON.stringify(selectedDates)
    : null;

  const allowedSectors = parseEventStringList(
    event.sectors,
    DEFAULT_EVENT_SECTORS,
  );
  const rawSector = String(formData.get("sector") ?? "").trim().slice(0, 50);
  const sector = rawSector
    ? matchAllowedEventOption(rawSector, allowedSectors)
    : null;
  if (rawSector && !sector) {
    return {
      error: "Selecione um tipo de ingresso / setor disponível neste evento.",
    };
  }

  const allowedCategories = parseEventStringList(
    event.ticketCategories,
    DEFAULT_TICKET_CATEGORIES.map((c) => c.value),
  );
  const rawTicketType = String(formData.get("ticketType") ?? "")
    .trim()
    .slice(0, 50);
  const ticketType = rawTicketType
    ? matchAllowedEventOption(rawTicketType, allowedCategories)
    : null;
  if (rawTicketType && !ticketType) {
    return {
      error: "Selecione uma categoria de ingresso disponível neste evento.",
    };
  }

  const rawDelivery = String(formData.get("deliveryMethod") ?? "").trim();
  const validDeliveries = new Set<string>(
    DELIVERY_METHODS.map((d) => d.value),
  );
  const deliveryMethod = validDeliveries.has(rawDelivery) ? rawDelivery : null;

  await prisma.priceAlert.upsert({
    where: { eventId_userId: { eventId, userId: user.id } },
    update: {
      maxPriceCents,
      quantity,
      eventDates: eventDatesJson,
      sector,
      ticketType,
      deliveryMethod,
      active: true,
    },
    create: {
      eventId,
      userId: user.id,
      maxPriceCents,
      quantity,
      eventDates: eventDatesJson,
      sector,
      ticketType,
      deliveryMethod,
    },
  });

  await prisma.interest.create({ data: { eventId, userId: user.id } });

  redirect(`/eventos/${event.slug}?alerta=criado`);
}
