"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ai } from "@/lib/ai";
import { notifyMany } from "@/lib/notifications";
import { daysUntil, formatBRL, parseBRLToCents, slugify } from "@/lib/format";
import { saveUpload } from "@/lib/uploads";
import {
  DELIVERY_METHODS,
  EVENT_CATEGORIES,
  TICKET_TYPES,
  type DeliveryMethod,
  type TicketType,
} from "@/lib/domain";

export type ListingState = { error?: string; success?: string } | undefined;

const newEventSchema = z.object({
  title: z.string().trim().min(3, "Informe o nome do evento."),
  date: z.string().min(1, "Informe a data do evento."),
  city: z.string().trim().min(2, "Informe a cidade."),
  state: z.string().trim().length(2, "Use a sigla do estado, ex.: SP."),
  venueName: z.string().trim().optional(),
  category: z.string().optional(),
});

async function resolveEventId(formData: FormData, userId: string) {
  const existingId = String(formData.get("eventId") ?? "").trim();
  if (existingId) {
    const event = await prisma.event.findUnique({ where: { id: existingId } });
    if (!event) throw new Error("Evento não encontrado.");
    return event.id;
  }

  const parsed = newEventSchema.safeParse({
    title: formData.get("newEventTitle"),
    date: formData.get("newEventDate"),
    city: formData.get("newEventCity"),
    state: formData.get("newEventState"),
    venueName: formData.get("newEventVenue") || undefined,
    category: formData.get("newEventCategory") || undefined,
  });

  if (!parsed.success) throw new Error(parsed.error.issues[0].message);

  const data = parsed.data;
  const date = new Date(`${data.date}T21:00:00`);
  if (Number.isNaN(date.getTime())) throw new Error("Data do evento inválida.");

  const state = data.state.toUpperCase();
  const category = EVENT_CATEGORIES.some((item) => item.value === data.category)
    ? data.category!
    : "OUTROS";

  let venueId: string | null = null;
  if (data.venueName) {
    const slug = slugify(`${data.venueName}-${data.city}`);
    const venue = await prisma.venue.upsert({
      where: { slug },
      update: {},
      create: { name: data.venueName, slug, city: data.city, state },
    });
    venueId = venue.id;
  }

  // Slug único: se já existir, acrescentamos um sufixo curto.
  const base = slugify(data.title);
  let slug = base;
  for (let attempt = 1; await prisma.event.findUnique({ where: { slug } }); attempt++) {
    slug = `${base}-${attempt}`;
  }

  const description = await ai().describeEvent({
    title: data.title,
    category,
    city: data.city,
    state,
    venue: data.venueName ?? null,
    date,
  });

  const event = await prisma.event.create({
    data: {
      slug,
      title: data.title,
      date,
      city: data.city,
      state,
      category,
      venueId,
      description,
      createdById: userId,
    },
  });

  return event.id;
}

export async function createListing(
  _state: ListingState,
  formData: FormData,
): Promise<ListingState> {
  const user = await requireUser("/entrar?next=/anunciar");

  let eventId: string;
  try {
    eventId = await resolveEventId(formData, user.id);
  } catch (error) {
    return { error: (error as Error).message };
  }

  const priceCents = parseBRLToCents(String(formData.get("price") ?? ""));
  if (!priceCents || priceCents < 500) {
    return { error: "Informe um preço válido (mínimo R$ 5,00)." };
  }

  const quantity = Math.min(
    20,
    Math.max(1, Number(formData.get("quantity") ?? 1) || 1),
  );

  const ticketType = String(formData.get("ticketType") ?? "INTEIRA");
  if (!TICKET_TYPES.some((type) => type.value === ticketType)) {
    return { error: "Tipo de ingresso inválido." };
  }

  const deliveryMethod = String(formData.get("deliveryMethod") ?? "TRANSFERENCIA");
  if (!DELIVERY_METHODS.some((method) => method.value === deliveryMethod)) {
    return { error: "Forma de entrega inválida." };
  }

  let proofUrl: string | null = null;
  const proof = formData.get("proof");
  if (proof instanceof File && proof.size > 0) {
    const upload = await saveUpload(proof, "comprovantes");
    if (!upload.ok) return { error: upload.error };
    proofUrl = upload.url;
  }

  // Sinais para a análise de risco.
  const [event, marketListings, completedSales] = await Promise.all([
    prisma.event.findUniqueOrThrow({ where: { id: eventId } }),
    prisma.listing.findMany({
      where: { eventId, status: "APPROVED" },
      select: { priceCents: true },
    }),
    prisma.order.count({ where: { sellerId: user.id, status: "CONCLUIDO" } }),
  ]);

  const daysUntilEvent = daysUntil(event.date);
  const marketPricesCents = marketListings.map((item) => item.priceCents);

  const [risk, fair] = await Promise.all([
    ai().assessListingRisk({
      priceCents,
      marketPricesCents,
      sellerAccountAgeDays: Math.floor(
        (Date.now() - user.createdAt.getTime()) / 86_400_000,
      ),
      sellerCompletedSales: completedSales,
      hasProof: Boolean(proofUrl),
      daysUntilEvent,
    }),
    ai().estimateFairPrice({
      eventTitle: event.title,
      ticketType,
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
      ticketType: ticketType as TicketType,
      sector: String(formData.get("sector") ?? "").trim() || null,
      acceptsOffers: formData.get("acceptsOffers") === "on",
      deliveryMethod: deliveryMethod as DeliveryMethod,
      proofUrl,
      notes: String(formData.get("notes") ?? "").trim() || null,
      // Risco alto vai direto para a fila humana; o resto publica na hora.
      status: risk.level === "alto" ? "PENDING" : "APPROVED",
      aiRiskScore: risk.score,
      aiRiskReason: risk.reasons.join(" · "),
      aiFairPriceCents: fair.fairPriceCents,
    },
  });

  // Avisa quem criou alerta de preço para este evento.
  const alerts = await prisma.priceAlert.findMany({
    where: {
      eventId,
      active: true,
      userId: { not: user.id },
      OR: [{ maxPriceCents: null }, { maxPriceCents: { gte: priceCents } }],
    },
  });

  if (listing.status === "APPROVED" && alerts.length) {
    await notifyMany(
      alerts.map((alert) => ({
        userId: alert.userId,
        type: "PRICE_ALERT",
        title: "Apareceu ingresso no seu alerta",
        body: `${event.title}: ingresso por ${formatBRL(priceCents)}.`,
        link: `/eventos/${event.slug}`,
      })),
    );
  }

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
  if (!eventId) return { error: "Escolha o evento que você procura." };

  const event = await prisma.event.findUnique({ where: { id: eventId } });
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
    where: { eventId_userId: { eventId, userId: user.id } },
    update: { maxPriceCents, quantity, active: true },
    create: { eventId, userId: user.id, maxPriceCents, quantity },
  });

  await prisma.interest.create({ data: { eventId, userId: user.id } });

  redirect(`/eventos/${event.slug}?alerta=criado`);
}
