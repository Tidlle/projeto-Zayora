import "server-only";

import { prisma } from "@/lib/prisma";
import { buildZayoraEmailHtml } from "@/lib/email-template";

export type NotificationInput = {
  userId: string;
  type: string;
  title: string;
  body: string;
  link?: string;
};

const EXTERNAL_TYPES = new Set([
  "ORDER_PAID",
  "ORDER_DELIVERED",
  "ORDER_COMPLETED",
  "ORDER_REFUNDED",
  "DISPUTE",
  "OFFER",
  "OFFER_ACCEPTED",
  "PRICE_ALERT",
  "PASSWORD_RESET",
]);

function appBaseUrl() {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/**
 * Dispara e-mail (via API Resend) e/ou WhatsApp (via webhook configurável)
 * quando as chaves de produção estão presentes no `.env`. Falhas externas
 * nunca quebram a transação interna.
 */
export async function sendExternalAlert(params: {
  email: string;
  phone?: string | null;
  title: string;
  body: string;
  link?: string;
}) {
  const fullUrl = params.link
    ? params.link.startsWith("http")
      ? params.link
      : `${appBaseUrl()}${params.link}`
    : appBaseUrl();

  const resendKey = process.env.RESEND_API_KEY;
  const mailFrom =
    process.env.MAIL_FROM ?? "Zayora <nao-responda@zayorapass.com.br>";

  if (resendKey) {
    try {
      const html = buildZayoraEmailHtml({
        title: params.title,
        body: params.body,
        ctaUrl: fullUrl,
        baseUrl: appBaseUrl(),
      });
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: mailFrom,
          to: [params.email],
          subject: `${params.title} — Zayora`,
          html,
          text: `${params.title}\n\n${params.body}\n\nAcesse: ${fullUrl}`,
        }),
      });
    } catch {
      // Silencioso: a notificação interna já está salva no banco.
    }
  } else if (process.env.MAIL_DEV_LOG === "1") {
    console.info(
      `[Zayora Mail/Dev] Para: ${params.email} | ${params.title} — ${params.body} (${fullUrl})`,
    );
  }

  const waUrl = process.env.WHATSAPP_WEBHOOK_URL;
  if (waUrl && params.phone) {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (process.env.WHATSAPP_API_TOKEN) {
        headers.Authorization = `Bearer ${process.env.WHATSAPP_API_TOKEN}`;
      }
      await fetch(waUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({
          phone: `55${params.phone.replace(/\D/g, "")}`,
          title: params.title,
          message: `${params.title}: ${params.body}\n${fullUrl}`,
        }),
      });
    } catch {
      // Silencioso para não bloquear o fluxo do usuário.
    }
  }
}

export async function notify(input: NotificationInput) {
  const created = await prisma.notification.create({ data: input });

  if (EXTERNAL_TYPES.has(input.type)) {
    const recipient = await prisma.user.findUnique({
      where: { id: input.userId },
      select: { email: true, phone: true },
    });
    if (recipient) {
      void sendExternalAlert({
        email: recipient.email,
        phone: recipient.phone,
        title: input.title,
        body: input.body,
        link: input.link,
      });
    }
  }

  return created;
}

export async function notifyMany(inputs: NotificationInput[]) {
  if (!inputs.length) return;
  await prisma.$transaction(
    inputs.map((data) => prisma.notification.create({ data })),
  );

  const external = inputs.filter((item) => EXTERNAL_TYPES.has(item.type));
  if (!external.length) return;

  const users = await prisma.user.findMany({
    where: { id: { in: external.map((item) => item.userId) } },
    select: { id: true, email: true, phone: true },
  });
  const byId = new Map(users.map((u) => [u.id, u]));

  for (const item of external) {
    const recipient = byId.get(item.userId);
    if (recipient) {
      void sendExternalAlert({
        email: recipient.email,
        phone: recipient.phone,
        title: item.title,
        body: item.body,
        link: item.link,
      });
    }
  }
}
