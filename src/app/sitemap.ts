import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (
    process.env.APP_URL?.trim() || "https://zayorapass.com.br"
  ).replace(/\/$/, "");

  const staticRoutes = [
    "",
    "/eventos",
    "/anunciar",
    "/como-funciona",
    "/bilheterias",
    "/inteligencia-artificial",
    "/indique",
    "/fale-conosco",
    "/termos",
    "/privacidade",
    "/reembolso",
  ].map((path) => ({
    url: `${baseUrl}${path}`,
    changeFrequency: "daily" as const,
    priority: path === "" ? 1 : 0.7,
  }));

  try {
    const events = await prisma.event.findMany({
      where: { status: "PUBLISHED", date: { gte: new Date() } },
      select: { slug: true, createdAt: true },
      orderBy: { date: "asc" },
      take: 500,
    });

    const eventRoutes = events.map((ev) => ({
      url: `${baseUrl}/eventos/${ev.slug}`,
      lastModified: ev.createdAt,
      changeFrequency: "hourly" as const,
      priority: 0.9,
    }));

    return [...staticRoutes, ...eventRoutes];
  } catch {
    return staticRoutes;
  }
}
