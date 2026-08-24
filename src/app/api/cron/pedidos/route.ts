import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runOrderMaintenance } from "@/lib/order-maintenance";

/**
 * Rotina de manutenção dos pedidos, para ser chamada por um agendador
 * (Vercel Cron, GitHub Actions, cron do servidor...) a cada hora.
 *
 *   curl -X POST https://seu-dominio/api/cron/pedidos \
 *     -H "Authorization: Bearer $CRON_SECRET"
 *
 * O segredo vai no cabeçalho, nunca na URL: query string vaza em log de
 * servidor, histórico de proxy e Referer.
 */

function isAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const header = request.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice(7) : "";

  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handle(request: Request) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json(
      { error: "CRON_SECRET não configurado no servidor." },
      { status: 503 },
    );
  }

  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const report = await runOrderMaintenance();

  return NextResponse.json({
    ...report,
    total:
      report.expiredUnpaid.length +
      report.refundedUndelivered.length +
      report.releasedToSeller.length,
  });
}

export async function POST(request: Request) {
  return handle(request);
}

// O Vercel Cron dispara com GET.
export async function GET(request: Request) {
  return handle(request);
}
