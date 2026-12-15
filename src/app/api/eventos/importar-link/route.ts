import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { importOfficialEventFromUrl } from "@/lib/event-metadata";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Acesso restrito a administradores." },
      { status: 403 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as { url?: string };
  const rawUrl = String(body.url ?? "").trim();
  if (!rawUrl) {
    return NextResponse.json(
      { error: "Informe o link oficial do evento na bilheteria." },
      { status: 400 },
    );
  }

  try {
    const metadata = await importOfficialEventFromUrl(rawUrl);
    return NextResponse.json({ ok: true, ...metadata });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Não foi possível importar os dados desse link.",
      },
      { status: 422 },
    );
  }
}
