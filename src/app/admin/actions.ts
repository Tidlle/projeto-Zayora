"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { ai } from "@/lib/ai";
import { notify, notifyMany } from "@/lib/notifications";
import { formatBRL, slugify } from "@/lib/format";
import { EVENT_CATEGORIES } from "@/lib/domain";
import {
  assertSafePublicHttpsUrl,
  detectBoxOfficeFromUrl,
  importOfficialEventFromUrl,
} from "@/lib/event-metadata";
import { triggerCompetitorReactions } from "@/lib/competitor-pricing";
import { refundBuyer, releaseEscrowToSeller } from "@/lib/orders";
import { isImage, saveUpload } from "@/lib/uploads";
import { revalidateCatalog } from "@/lib/queries";

export type AdminEventState =
  | { error?: string; success?: string }
  | undefined;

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

  revalidateCatalog();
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

  revalidateCatalog();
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

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseExtraDatesInput(raw: string, primaryIso: string): string | null {
  const dates = Array.from(
    new Set(
      raw
        .split(/[\s,;]+/)
        .map((d) => d.trim())
        .filter((d) => ISO_DATE_RE.test(d) && d !== primaryIso),
    ),
  ).sort();
  return dates.length ? JSON.stringify(dates) : null;
}

function isInternalEventCoverUrl(url: string): boolean {
  return /^\/api\/arquivos\/eventos\/[0-9a-f-]{36}\.(png|jpg|webp)$/i.test(
    url.trim(),
  );
}

/** Cria um evento oficial pelo painel administrativo (com upload ou importação automática por link). */
export async function createAdminEvent(
  _state: AdminEventState,
  formData: FormData,
): Promise<AdminEventState> {
  const admin = await requireAdmin();

  const title = String(formData.get("title") ?? "").trim();
  if (title.length < 3) {
    return { error: "Informe o nome do evento (mínimo 3 caracteres)." };
  }

  const dateStr = String(formData.get("date") ?? "").trim();
  if (!ISO_DATE_RE.test(dateStr)) {
    return { error: "Informe uma data principal válida." };
  }
  const date = new Date(`${dateStr}T21:00:00`);
  if (Number.isNaN(date.getTime())) {
    return { error: "Data do evento inválida." };
  }

  const state = String(formData.get("state") ?? "")
    .trim()
    .toUpperCase();
  const city = String(formData.get("city") ?? "").trim();
  if (state.length !== 2 || city.length < 2) {
    return { error: "Informe o Estado (UF) e a Cidade do evento." };
  }

  const rawCat = String(formData.get("category") ?? "SHOW").trim();
  const category = EVENT_CATEGORIES.some((c) => c.value === rawCat)
    ? rawCat
    : "SHOW";

  const venueName = String(formData.get("venueName") ?? "").trim();
  let boxOffice = String(formData.get("boxOffice") ?? "").trim() || null;
  let description = String(formData.get("description") ?? "").trim() || null;
  const extraDates = parseExtraDatesInput(
    String(formData.get("extraDates") ?? ""),
    dateStr,
  );

  let officialUrl: string | null = null;
  const rawOfficial = String(formData.get("officialUrl") ?? "").trim();
  if (rawOfficial) {
    try {
      officialUrl = (await assertSafePublicHttpsUrl(rawOfficial)).toString();
      if (!boxOffice) boxOffice = detectBoxOfficeFromUrl(officialUrl);
    } catch (error) {
      return { error: (error as Error).message };
    }
  }

  let imageUrl: string | null = null;
  const preImported = String(formData.get("importedImageUrl") ?? "").trim();
  if (preImported && isInternalEventCoverUrl(preImported)) {
    imageUrl = preImported;
  }

  const coverFile = formData.get("coverFile");
  if (coverFile instanceof File && coverFile.size > 0) {
    if (!isImage(coverFile)) {
      return { error: "A capa precisa ser PNG, JPG ou WebP." };
    }
    const uploaded = await saveUpload(coverFile, "eventos");
    if (!uploaded.ok) return { error: uploaded.error };
    imageUrl = uploaded.url;
  } else if (!imageUrl && officialUrl) {
    const imported = await importOfficialEventFromUrl(officialUrl).catch(
      () => null,
    );
    if (imported) {
      imageUrl = imported.imageUrl;
      if (!boxOffice && imported.boxOffice) boxOffice = imported.boxOffice;
      if (!description && imported.description) {
        description = imported.description;
      }
    }
  }

  let venueId: string | null = null;
  if (venueName) {
    const vSlug = slugify(`${venueName}-${city}`);
    const venue = await prisma.venue.upsert({
      where: { slug: vSlug },
      update: {},
      create: { name: venueName, slug: vSlug, city, state },
    });
    venueId = venue.id;
  }

  const base = slugify(title);
  let slug = base;
  for (
    let attempt = 1;
    await prisma.event.findUnique({ where: { slug } });
    attempt++
  ) {
    slug = `${base}-${attempt}`;
  }

  if (!description) {
    description = await ai().describeEvent({
      title,
      category,
      city,
      state,
      venue: venueName || null,
      date,
    });
  }

  await prisma.event.create({
    data: {
      slug,
      title,
      description,
      date,
      extraDates,
      category,
      imageUrl,
      officialUrl,
      boxOffice,
      city,
      state,
      venueId,
      status: "PUBLISHED",
      createdById: admin.id,
    },
  });

  revalidateCatalog();
  revalidatePath("/");
  revalidatePath("/eventos");
  revalidatePath("/admin");
  revalidatePath("/admin/eventos");
  return { success: `Evento “${title}” criado com sucesso!` };
}

/** Atualiza dados e/ou capa oficial de um evento existente no painel admin. */
export async function updateAdminEvent(
  _state: AdminEventState,
  formData: FormData,
): Promise<AdminEventState> {
  await requireAdmin();

  const eventId = String(formData.get("eventId") ?? "").trim();
  const existing = await prisma.event.findUnique({ where: { id: eventId } });
  if (!existing) return { error: "Evento não encontrado." };

  const title = String(formData.get("title") ?? "").trim();
  if (title.length < 3) {
    return { error: "O título precisa ter ao menos 3 caracteres." };
  }

  const dateStr = String(formData.get("date") ?? "").trim();
  if (!ISO_DATE_RE.test(dateStr)) {
    return { error: "Informe uma data válida." };
  }
  const date = new Date(`${dateStr}T21:00:00`);
  if (Number.isNaN(date.getTime())) return { error: "Data inválida." };

  const state = String(formData.get("state") ?? "")
    .trim()
    .toUpperCase();
  const city = String(formData.get("city") ?? "").trim();
  if (state.length !== 2 || city.length < 2) {
    return { error: "Informe Estado (UF) e Cidade válidos." };
  }

  const rawCat = String(formData.get("category") ?? existing.category).trim();
  const category = EVENT_CATEGORIES.some((c) => c.value === rawCat)
    ? rawCat
    : existing.category;

  const rawStatus = String(formData.get("status") ?? existing.status).trim();
  const status = ["PUBLISHED", "ARCHIVED", "DRAFT"].includes(rawStatus)
    ? rawStatus
    : existing.status;

  let boxOffice = String(formData.get("boxOffice") ?? "").trim() || null;
  const description = String(formData.get("description") ?? "").trim() || null;
  const extraDates = parseExtraDatesInput(
    String(formData.get("extraDates") ?? ""),
    dateStr,
  );

  let officialUrl: string | null = null;
  const rawOfficial = String(formData.get("officialUrl") ?? "").trim();
  if (rawOfficial) {
    try {
      officialUrl = (await assertSafePublicHttpsUrl(rawOfficial)).toString();
      if (!boxOffice) boxOffice = detectBoxOfficeFromUrl(officialUrl);
    } catch (error) {
      return { error: (error as Error).message };
    }
  }

  let imageUrl = existing.imageUrl;
  let pendingImageUrl = existing.pendingImageUrl;

  if (formData.get("removeCover") === "1") {
    imageUrl = null;
  }

  const preImported = String(formData.get("importedImageUrl") ?? "").trim();
  if (preImported && isInternalEventCoverUrl(preImported)) {
    imageUrl = preImported;
    pendingImageUrl = null;
  }

  const coverFile = formData.get("coverFile");
  if (coverFile instanceof File && coverFile.size > 0) {
    if (!isImage(coverFile)) {
      return { error: "A capa enviada precisa ser PNG, JPG ou WebP." };
    }
    const uploaded = await saveUpload(coverFile, "eventos");
    if (!uploaded.ok) return { error: uploaded.error };
    imageUrl = uploaded.url;
    pendingImageUrl = null;
  } else if (formData.get("pullFromOfficialUrl") === "1" && officialUrl) {
    try {
      const imported = await importOfficialEventFromUrl(officialUrl);
      if (!imported.imageUrl) {
        return {
          error:
            "Não encontramos uma imagem og:image pública nesse link. Envie a arte manualmente.",
        };
      }
      imageUrl = imported.imageUrl;
      pendingImageUrl = null;
      if (!boxOffice && imported.boxOffice) boxOffice = imported.boxOffice;
    } catch (error) {
      return { error: (error as Error).message };
    }
  }

  await prisma.event.update({
    where: { id: existing.id },
    data: {
      title,
      date,
      extraDates,
      category,
      state,
      city,
      boxOffice,
      officialUrl,
      description,
      status,
      imageUrl,
      pendingImageUrl,
    },
  });

  revalidateCatalog();
  revalidatePath("/");
  revalidatePath("/eventos");
  revalidatePath(`/eventos/${existing.slug}`);
  revalidatePath("/admin/eventos");
  return { success: "Evento atualizado com sucesso!" };
}

/** Aprova a capa oficial extraída automaticamente do link informado pelo vendedor. */
export async function approvePendingEventCover(formData: FormData) {
  await requireAdmin();
  const eventId = String(formData.get("eventId") ?? "").trim();
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event || !event.pendingImageUrl) return;

  await prisma.event.update({
    where: { id: event.id },
    data: {
      imageUrl: event.pendingImageUrl,
      pendingImageUrl: null,
    },
  });

  revalidateCatalog();
  revalidatePath("/");
  revalidatePath("/eventos");
  revalidatePath(`/eventos/${event.slug}`);
  revalidatePath("/admin");
  revalidatePath("/admin/eventos");
}

/** Descarta a capa sugerida mantendo o evento sem foto externa. */
export async function rejectPendingEventCover(formData: FormData) {
  await requireAdmin();
  const eventId = String(formData.get("eventId") ?? "").trim();
  await prisma.event.updateMany({
    where: { id: eventId },
    data: { pendingImageUrl: null },
  });
  revalidatePath("/admin");
  revalidatePath("/admin/eventos");
}
