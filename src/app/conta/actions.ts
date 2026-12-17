"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { destroySession, hashPassword, requireUser } from "@/lib/auth";
import { notify, notifyMany } from "@/lib/notifications";
import { payments } from "@/lib/payments";
import { formatBRL, parseBRLToCents } from "@/lib/format";
import { triggerCompetitorReactions } from "@/lib/competitor-pricing";
import {
  calcOrderAmounts,
  checkoutReservationExpiresAt,
  matchesPriceAlert,
  MIN_WITHDRAW_CENTS,
} from "@/lib/domain";
import { generateOrderCode } from "@/lib/orders";
import { revalidateCatalog } from "@/lib/queries";
import {
  isValidCPF,
  normalizePhone,
  onlyDigits,
  validatePixKeyAgainstUser,
} from "@/lib/validation";
import { isImage, saveUpload } from "@/lib/uploads";

export type AccountState = { error?: string; success?: string } | undefined;

/** Aceitar uma proposta cria o pedido já no valor e quantidade negociados. */
export async function acceptOffer(formData: FormData) {
  const user = await requireUser();
  const offerId = String(formData.get("offerId"));

  const offer = await prisma.offer.findUnique({
    where: { id: offerId },
    include: { listing: { include: { event: true } } },
  });

  if (!offer || offer.status !== "PENDING") return;
  if (offer.listing.sellerId !== user.id) return;
  if (
    offer.listing.status !== "APPROVED" ||
    offer.listing.quantity < offer.quantity
  ) {
    return;
  }

  const amounts = calcOrderAmounts(
    offer.amountCents,
    offer.quantity,
    0,
    offer.listing.absorbsBuyerFee,
  );
  const reservedUntil = checkoutReservationExpiresAt(new Date());

  const order = await prisma.$transaction(async (tx) => {
    const reserved = await tx.listing.updateMany({
      where: {
        id: offer.listingId,
        status: "APPROVED",
        quantity: { gte: offer.quantity },
      },
      data: { quantity: { decrement: offer.quantity } },
    });
    if (reserved.count === 0) return null;

    const updatedListing = await tx.listing.findUnique({
      where: { id: offer.listingId },
      select: { quantity: true },
    });
    if (updatedListing && updatedListing.quantity === 0) {
      await tx.listing.update({
        where: { id: offer.listingId },
        data: { status: "SOLD" },
      });
    }

    const created = await tx.order.create({
      data: {
        code: generateOrderCode(),
        listingId: offer.listingId,
        eventId: offer.listing.eventId,
        buyerId: offer.buyerId,
        sellerId: user.id,
        quantity: offer.quantity,
        unitPriceCents: offer.amountCents,
        ...amounts,
        status: "AGUARDANDO_PAGAMENTO",
        reservedUntil,
      },
    });

    await tx.offer.update({
      where: { id: offerId },
      data: { status: "ACCEPTED" },
    });

    await tx.orderEvent.create({
      data: {
        orderId: created.id,
        type: "CRIADO",
        message: `Proposta de ${formatBRL(offer.amountCents)} (${offer.quantity} un.) aceita pelo vendedor. Estoque reservado por 15 minutos.`,
      },
    });

    return created;
  });

  if (!order) return;

  await notify({
    userId: offer.buyerId,
    type: "OFFER_ACCEPTED",
    title: "Sua proposta foi aceita",
    body: `${offer.listing.event.title}: finalize o pagamento de ${formatBRL(amounts.subtotalCents)} para garantir ${offer.quantity} ingresso(s).`,
    link: `/pedidos/${order.code}`,
  });

  revalidateCatalog();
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

  revalidateCatalog();
  revalidatePath("/conta/anuncios");
}

export async function updateListingPrice(formData: FormData) {
  const user = await requireUser();
  const listingId = String(formData.get("listingId"));
  const newPriceCents = parseBRLToCents(String(formData.get("price") ?? ""));

  if (!newPriceCents || newPriceCents < 500) return;

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    include: { event: true },
  });
  if (!listing || listing.sellerId !== user.id || listing.status !== "APPROVED") {
    return;
  }
  if (newPriceCents === listing.priceCents) return;

  const lowered = newPriceCents < listing.priceCents;

  await prisma.listing.update({
    where: { id: listingId },
    data: {
      priceCents: newPriceCents,
      previousPriceCents: lowered
        ? (listing.previousPriceCents &&
          listing.previousPriceCents > listing.priceCents
            ? listing.previousPriceCents
            : listing.priceCents)
        : null,
    },
  });

  if (lowered) {
    const rawAlerts = await prisma.priceAlert.findMany({
      where: {
        eventId: listing.eventId,
        active: true,
        userId: { not: user.id },
        maxPriceCents: { gte: newPriceCents, lt: listing.priceCents },
      },
    });
    const alerts = rawAlerts.filter((alert) =>
      matchesPriceAlert(alert, listing),
    );
    if (alerts.length) {
      await notifyMany(
        alerts.map((alert) => ({
          userId: alert.userId,
          type: "PRICE_ALERT",
          title: "Preço baixou no seu alerta!",
          body: `${listing.event.title}: ingresso caiu para ${formatBRL(newPriceCents)}.`,
          link: `/eventos/${listing.event.slug}`,
        })),
      );
    }

    await triggerCompetitorReactions({
      eventId: listing.eventId,
      eventTitle: listing.event.title,
      eventSlug: listing.event.slug,
      excludeListingId: listing.id,
      excludeSellerId: user.id,
      sector: listing.sector,
      priceCents: newPriceCents,
      moment: "PUBLISH",
    });
  }

  revalidateCatalog();
  revalidatePath("/conta/anuncios");
  revalidatePath(`/eventos/${listing.event.slug}`);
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

  revalidateCatalog();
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
      document: z.string().trim().optional(),
      phone: z.string().trim().optional(),
      pixKey: z.string().trim().max(120).optional(),
      bio: z.string().trim().max(300).optional(),
      zipCode: z
        .string()
        .transform((v) => v.replace(/\D/g, ""))
        .refine((v) => v.length === 8, "Informe um CEP válido com 8 dígitos."),
      street: z.string().trim().min(3, "Informe o endereço (rua/avenida)."),
      number: z.string().trim().min(1, "Informe o número do endereço."),
      complement: z.string().trim().optional(),
      neighborhood: z.string().trim().min(2, "Informe o bairro."),
      city: z.string().trim().min(2, "Informe a cidade."),
      state: z
        .string()
        .trim()
        .toUpperCase()
        .length(2, "Informe a UF com 2 letras."),
    })
    .safeParse({
      name: formData.get("name"),
      document: formData.get("document") || undefined,
      phone: formData.get("phone") || undefined,
      pixKey: formData.get("pixKey") || undefined,
      bio: formData.get("bio") || undefined,
      zipCode: formData.get("zipCode"),
      street: formData.get("street"),
      number: formData.get("number"),
      complement: formData.get("complement") || undefined,
      neighborhood: formData.get("neighborhood"),
      city: formData.get("city"),
      state: formData.get("state"),
    });

  if (!parsed.success) return { error: parsed.error.issues[0].message };

  let selfieUrl = user.selfieUrl;
  const selfieFile = formData.get("selfie");
  if (selfieFile instanceof File && selfieFile.size > 0) {
    if (!isImage(selfieFile)) {
      return { error: "A foto facial precisa ser PNG, JPG ou WebP." };
    }
    const uploaded = await saveUpload(selfieFile, "selfies");
    if (!uploaded.ok) return { error: uploaded.error };
    selfieUrl = uploaded.url;
  } else if (!selfieUrl) {
    return {
      error: "Envie ou capture sua foto facial para completar seu cadastro.",
    };
  }

  let cpfDigits = user.document;
  if (parsed.data.document) {
    const candidate = onlyDigits(parsed.data.document);
    if (!isValidCPF(candidate)) {
      return { error: "Informe um CPF válido com 11 dígitos." };
    }
    if (user.document && user.document !== candidate) {
      return {
        error: "O CPF vinculado à conta não pode ser alterado após validado.",
      };
    }
    const existing = await prisma.user.findUnique({
      where: { document: candidate },
      select: { id: true },
    });
    if (existing && existing.id !== user.id) {
      return {
        error: "Este CPF já está vinculado a outra conta no Zayora.",
      };
    }
    cpfDigits = candidate;
  }

  let phoneDigits: string | null = null;
  if (parsed.data.phone) {
    phoneDigits = normalizePhone(parsed.data.phone);
    if (!phoneDigits) {
      return {
        error: "Informe um WhatsApp/telefone válido com DDD, ex.: (11) 99999-9999.",
      };
    }
  }

  let normalizedPix: string | null = null;
  if (parsed.data.pixKey) {
    const pixValidation = validatePixKeyAgainstUser(
      parsed.data.pixKey,
      cpfDigits,
    );
    if (!pixValidation.ok) return { error: pixValidation.error };
    normalizedPix = pixValidation.normalized;
  }

  // Regra definida: CPF + WhatsApp válidos verificam a identidade na hora.
  const verified = Boolean(cpfDigits && phoneDigits);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      name: parsed.data.name,
      document: cpfDigits,
      phone: phoneDigits,
      pixKey: normalizedPix,
      bio: parsed.data.bio ?? null,
      zipCode: parsed.data.zipCode,
      street: parsed.data.street,
      number: parsed.data.number,
      complement: parsed.data.complement || null,
      neighborhood: parsed.data.neighborhood,
      city: parsed.data.city,
      state: parsed.data.state,
      selfieUrl,
      verified,
    },
  });

  revalidatePath("/conta");
  revalidatePath("/anunciar");
  return {
    success: verified
      ? "Perfil atualizado! Sua conta está com Identidade Verificada."
      : "Perfil atualizado.",
  };
}

export async function completeSellerKyc(
  _state: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const user = await requireUser();

  const rawDoc = String(formData.get("document") ?? "").trim();
  const rawPhone = String(formData.get("phone") ?? "").trim();

  const cpfDigits = user.document ?? onlyDigits(rawDoc);
  if (!cpfDigits || !isValidCPF(cpfDigits)) {
    return { error: "Informe um CPF válido (11 dígitos)." };
  }

  const existing = await prisma.user.findUnique({
    where: { document: cpfDigits },
    select: { id: true },
  });
  if (existing && existing.id !== user.id) {
    return { error: "Este CPF já está cadastrado em outra conta." };
  }

  const phoneDigits = normalizePhone(rawPhone);
  if (!phoneDigits) {
    return { error: "Informe seu WhatsApp com DDD, ex.: (11) 99999-9999." };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      document: cpfDigits,
      phone: phoneDigits,
      pixKey: user.pixKey ?? cpfDigits,
      verified: true,
    },
  });

  revalidatePath("/anunciar");
  revalidatePath("/conta");
  return { success: "Identidade verificada! Você já pode publicar seu anúncio." };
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

  if (!user.document) {
    return {
      error: "Cadastre seu CPF na aba Perfil antes de solicitar o saque.",
    };
  }
  if (!user.pixKey) {
    return {
      error: "Cadastre sua chave Pix no perfil antes de solicitar o saque.",
    };
  }

  const pixCheck = validatePixKeyAgainstUser(user.pixKey, user.document);
  if (!pixCheck.ok) return { error: pixCheck.error };

  if (user.balanceCents < MIN_WITHDRAW_CENTS) {
    return {
      error: `O valor mínimo para saque é ${formatBRL(MIN_WITHDRAW_CENTS)}.`,
    };
  }

  const rawAmount = String(formData.get("amount") ?? "").trim();
  const amountCents = rawAmount
    ? parseBRLToCents(rawAmount)
    : user.balanceCents;

  if (!amountCents || amountCents < MIN_WITHDRAW_CENTS) {
    return {
      error: `Informe um valor de no mínimo ${formatBRL(MIN_WITHDRAW_CENTS)}.`,
    };
  }
  if (amountCents > user.balanceCents) {
    return { error: "O valor solicitado é maior que o seu saldo disponível." };
  }

  // Debita o saldo atomicamente antes de chamar o gateway (evita race condition TOCTOU).
  const withdrawal = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: { id: user.id, balanceCents: { gte: amountCents } },
      data: { balanceCents: { decrement: amountCents } },
    });
    if (updated.count === 0) return null;

    return tx.withdrawal.create({
      data: {
        userId: user.id,
        amountCents,
        pixKey: pixCheck.normalized,
        status: "PENDENTE",
      },
    });
  });

  if (!withdrawal) {
    return { error: "Saldo insuficiente para concluir o saque." };
  }

  const transfer = await payments().createPixTransfer({
    amountCents,
    pixKey: pixCheck.normalized,
    userCpfDigits: user.document,
    description: `Saque carteira Zayora — ${user.name}`,
  });

  if (!transfer.ok) {
    await prisma.$transaction([
      prisma.withdrawal.update({
        where: { id: withdrawal.id },
        data: { status: "FALHOU", failureReason: transfer.error },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: { balanceCents: { increment: amountCents } },
      }),
    ]);
    return { error: transfer.error };
  }

  await prisma.$transaction([
    prisma.withdrawal.update({
      where: { id: withdrawal.id },
      data: {
        status: transfer.status,
        externalTransferId: transfer.externalTransferId,
        processedAt: transfer.status === "PROCESSADO" ? new Date() : null,
      },
    }),
    prisma.notification.create({
      data: {
        userId: user.id,
        type: "WITHDRAW",
        title:
          transfer.status === "PROCESSADO"
            ? "Saque via Pix realizado"
            : "Saque em processamento",
        body:
          transfer.provider === "ASAAS"
            ? `Transferência Pix de ${formatBRL(amountCents)} iniciada para ${pixCheck.normalized}.`
            : `${formatBRL(amountCents)} enviados para a chave Pix ${pixCheck.normalized} (simulação local).`,
        link: "/conta/carteira",
      },
    }),
  ]);

  revalidatePath("/conta/carteira");
  revalidatePath("/conta");
  return {
    success: `Saque de ${formatBRL(amountCents)} solicitado com sucesso.`,
  };
}

export async function goToOrder(formData: FormData) {
  redirect(`/pedidos/${String(formData.get("code"))}`);
}

/**
 * Eliminação / anonimização de dados pessoais a pedido do titular (Art. 18, VI, LGPD),
 * preservando registros transacionais anonimizados quando exigido por lei (Art. 16, I).
 */
export async function deleteMyAccount(
  _state: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const user = await requireUser();

  const confirmation = String(formData.get("confirmation") ?? "")
    .trim()
    .toUpperCase();
  if (confirmation !== "EXCLUIR") {
    return { error: 'Digite a palavra "EXCLUIR" para confirmar.' };
  }

  if (user.balanceCents > 0) {
    return {
      error:
        "Você ainda possui saldo disponível na carteira. Solicite o saque antes de excluir sua conta.",
    };
  }

  const [activeOrders, pendingWithdrawals, totalOrders] = await Promise.all([
    prisma.order.count({
      where: {
        OR: [{ buyerId: user.id }, { sellerId: user.id }],
        status: {
          in: ["AGUARDANDO_PAGAMENTO", "EM_CUSTODIA", "ENTREGUE", "EM_DISPUTA"],
        },
      },
    }),
    prisma.withdrawal.count({
      where: { userId: user.id, status: "PENDENTE" },
    }),
    prisma.order.count({
      where: { OR: [{ buyerId: user.id }, { sellerId: user.id }] },
    }),
  ]);

  if (activeOrders > 0) {
    return {
      error:
        "Existem pedidos em andamento vinculados à sua conta. Conclua ou cancele os pedidos antes da exclusão.",
    };
  }

  if (pendingWithdrawals > 0) {
    return {
      error:
        "Aguarde a conclusão do seu saque em processamento antes de excluir a conta.",
    };
  }

  if (totalOrders === 0) {
    await prisma.user.delete({ where: { id: user.id } });
  } else {
    const anonHash = await hashPassword(randomBytes(32).toString("hex"));
    await prisma.$transaction([
      prisma.listing.updateMany({
        where: { sellerId: user.id, status: { in: ["PENDING", "APPROVED"] } },
        data: { status: "CANCELLED" },
      }),
      prisma.priceAlert.deleteMany({ where: { userId: user.id } }),
      prisma.comment.deleteMany({ where: { userId: user.id } }),
      prisma.notification.deleteMany({ where: { userId: user.id } }),
      prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
      prisma.user.update({
        where: { id: user.id },
        data: {
          name: "Titular Anonimizado",
          email: `anon-${user.id}@excluido.zayora.invalid`,
          passwordHash: anonHash,
          phone: null,
          document: null,
          googleId: null,
          avatarUrl: null,
          bio: null,
          pixKey: null,
          verified: false,
          lastSeenAt: null,
        },
      }),
    ]);
  }

  await destroySession();
  redirect("/?conta=excluida");
}
