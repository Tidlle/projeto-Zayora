import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { readPrivateUpload } from "@/lib/uploads";

/**
 * Serve arquivos privados (comprovantes e ingressos entregues) apenas para
 * quem faz parte do anúncio/pedido ou para administradores.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ folder: string; filename: string }> },
) {
  const { folder, filename } = await context.params;

  // Capas de eventos cadastrados por usuários são públicas.
  if (folder === "eventos") {
    const file = await readPrivateUpload(folder, filename);
    if (!file) {
      return NextResponse.json(
        { error: "Arquivo não encontrado." },
        { status: 404 },
      );
    }
    return new NextResponse(new Uint8Array(file.data), {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": `inline; filename="${filename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const url = `/api/arquivos/${folder}/${filename}`;

  let allowed = user.role === "ADMIN";

  if (!allowed && folder === "comprovantes") {
    const listing = await prisma.listing.findFirst({
      where: {
        proofUrl: url,
        OR: [
          { sellerId: user.id },
          {
            orders: {
              some: {
                buyerId: user.id,
                status: { in: ["EM_CUSTODIA", "ENTREGUE", "CONCLUIDO", "EM_DISPUTA"] },
              },
            },
          },
        ],
      },
      select: { id: true },
    });
    allowed = Boolean(listing);
  }

  if (!allowed && folder === "ingressos") {
    const [order, message, ownVaultListing] = await Promise.all([
      prisma.order.findFirst({
        where: {
          deliveryFileUrl: url,
          OR: [
            { sellerId: user.id },
            {
              buyerId: user.id,
              status: { in: ["EM_CUSTODIA", "ENTREGUE", "CONCLUIDO", "EM_DISPUTA"] },
            },
          ],
        },
        select: { id: true },
      }),
      prisma.orderMessage.findFirst({
        where: {
          attachmentUrl: url,
          order: { OR: [{ buyerId: user.id }, { sellerId: user.id }] },
        },
        select: { id: true },
      }),
      prisma.listing.findFirst({
        where: {
          vaultFileUrl: url,
          sellerId: user.id,
        },
        select: { id: true },
      }),
    ]);
    allowed = Boolean(order || message || ownVaultListing);
  }

  if (!allowed && folder === "selfies") {
    const owner = await prisma.user.findFirst({
      where: { id: user.id, selfieUrl: url },
      select: { id: true },
    });
    allowed = Boolean(owner);
  }

  if (!allowed) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const file = await readPrivateUpload(folder, filename);
  if (!file) {
    return NextResponse.json({ error: "Arquivo não encontrado." }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(file.data), {
    status: 200,
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `inline; filename="${filename}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
