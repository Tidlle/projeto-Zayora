import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (
    process.env.APP_URL?.trim() || "https://zayorapass.com.br"
  ).replace(/\/$/, "");

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/conta", "/pedidos", "/api/", "/u/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
