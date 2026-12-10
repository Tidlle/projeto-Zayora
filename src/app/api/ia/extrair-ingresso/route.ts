import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { ai } from "@/lib/ai";
import { checkRateLimit } from "@/lib/rate-limit";
import { isImage } from "@/lib/uploads";

/**
 * Lê o print do ingresso e devolve os campos já preenchidos.
 * A imagem não é gravada em disco: só passa pela camada de IA.
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const rl = checkRateLimit(`ai-extract:${session.userId}`, 10, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Muitas leituras seguidas. Aguarde alguns minutos." },
      { status: 429 },
    );
  }

  const formData = await request.formData();
  const file = formData.get("image");

  if (!(file instanceof File) || !isImage(file)) {
    return NextResponse.json(
      { error: "Envie uma imagem PNG, JPG ou WebP." },
      { status: 400 },
    );
  }

  if (file.size > 8 * 1024 * 1024) {
    return NextResponse.json(
      { error: "A imagem precisa ter no máximo 8 MB." },
      { status: 400 },
    );
  }

  const knownEvents = await prisma.event.findMany({
    where: { status: "PUBLISHED", date: { gte: new Date() } },
    orderBy: { date: "asc" },
    take: 60,
    select: { id: true, title: true, date: true, city: true, boxOffice: true },
  });

  const extracted = await ai().extractTicketFromImage(
    {
      base64: Buffer.from(await file.arrayBuffer()).toString("base64"),
      mediaType: file.type,
    },
    knownEvents,
  );

  // Tentamos casar o título extraído com um evento já cadastrado.
  const match = extracted.eventTitle
    ? knownEvents.find(
        (event) =>
          event.title.toLowerCase() === extracted.eventTitle!.toLowerCase(),
      ) ??
      knownEvents.find((event) =>
        event.title
          .toLowerCase()
          .includes(extracted.eventTitle!.toLowerCase().slice(0, 12)),
      )
    : undefined;

  return NextResponse.json({
    ...extracted,
    matchedEventId: match?.id ?? null,
    matchedEventTitle: match?.title ?? null,
    matchedEventBoxOffice: match?.boxOffice ?? null,
  });
}
