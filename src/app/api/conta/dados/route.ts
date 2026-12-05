import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/**
 * Portabilidade e acesso aos dados pessoais do titular (Art. 18, II e V, LGPD).
 * Exporta todos os registros vinculados à conta autenticada em JSON estruturado.
 */
export async function GET() {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const data = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      document: true,
      bio: true,
      verified: true,
      balanceCents: true,
      pixKey: true,
      referralCode: true,
      lastSeenAt: true,
      createdAt: true,
      listings: {
        select: {
          id: true,
          quantity: true,
          priceCents: true,
          ticketType: true,
          sector: true,
          status: true,
          createdAt: true,
          event: { select: { title: true, slug: true, date: true } },
        },
      },
      offers: {
        select: {
          id: true,
          quantity: true,
          amountCents: true,
          status: true,
          createdAt: true,
        },
      },
      purchases: {
        select: {
          code: true,
          quantity: true,
          subtotalCents: true,
          paymentFeeCents: true,
          totalCents: true,
          status: true,
          paymentMethod: true,
          createdAt: true,
          paidAt: true,
          confirmedAt: true,
          event: { select: { title: true, date: true } },
        },
      },
      sales: {
        select: {
          code: true,
          quantity: true,
          subtotalCents: true,
          feeCents: true,
          sellerPayoutCents: true,
          status: true,
          createdAt: true,
          deliveredAt: true,
          releasedAt: true,
          event: { select: { title: true, date: true } },
        },
      },
      withdrawals: {
        select: {
          id: true,
          amountCents: true,
          pixKey: true,
          status: true,
          createdAt: true,
          processedAt: true,
        },
      },
      commissions: {
        select: {
          id: true,
          amountCents: true,
          status: true,
          createdAt: true,
        },
      },
      priceAlerts: {
        select: {
          maxPriceCents: true,
          quantity: true,
          active: true,
          createdAt: true,
          event: { select: { title: true, slug: true } },
        },
      },
      comments: {
        select: {
          body: true,
          createdAt: true,
          event: { select: { title: true, slug: true } },
        },
      },
      notifications: {
        take: 100,
        orderBy: { createdAt: "desc" },
        select: {
          type: true,
          title: true,
          body: true,
          readAt: true,
          createdAt: true,
        },
      },
    },
  });

  const payload = {
    exportedAt: new Date().toISOString(),
    controller: "Zayora Intermediação Digital",
    legalBasis: "Art. 18, II e V, da Lei nº 13.709/2018 (LGPD)",
    titular: data,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="zayora-dados-${sessionUser.id.slice(0, 8)}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
