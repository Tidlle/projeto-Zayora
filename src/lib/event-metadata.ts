import "server-only";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { saveUploadBuffer } from "./uploads";

const MAX_HTML_BYTES = 1_500_000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 4;

const BOX_OFFICE_BY_DOMAIN: [string, string][] = [
  ["sympla.com", "Sympla"],
  ["ingresse.com", "Ingresse"],
  ["ticketmaster.com", "Ticketmaster"],
  ["eventim.com", "Eventim"],
  ["shotgun.live", "Shotgun"],
  ["ticket360.com", "Ticket360"],
  ["futebolcard.com", "Futebol Card"],
  ["totalacesso.com", "Total Acesso"],
  ["blueticket.com", "Blueticket"],
  ["zig.tickets", "Zig.tickets"],
  ["guicheweb.com", "Guichê Web"],
  ["uhuu.com", "Uhuu"],
  ["bilheteriadigital.com", "Bilheteria Digital"],
];

export type ImportedEventMetadata = {
  officialUrl: string;
  boxOffice: string | null;
  title: string | null;
  description: string | null;
  dateIso: string | null;
  venueName: string | null;
  city: string | null;
  state: string | null;
  imageUrl: string | null;
};

function isPrivateIpAddress(ip: string): boolean {
  const normalized = ip.toLowerCase().replace(/^::ffff:/, "");
  if (isIP(normalized) === 4) {
    const parts = normalized.split(".").map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }

  if (
    normalized === "::1" ||
    normalized === "::" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe8") ||
    normalized.startsWith("fe9") ||
    normalized.startsWith("fea") ||
    normalized.startsWith("feb")
  ) {
    return true;
  }
  return false;
}

/** Valida que a URL é HTTPS pública e não resolve para IPs privados/loopback (anti-SSRF). */
export async function assertSafePublicHttpsUrl(raw: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw new Error("Informe um link válido começando com https://");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("O link oficial precisa começar com https://");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error("Endereço não permitido.");
  }

  if (isIP(host) && isPrivateIpAddress(host)) {
    throw new Error("Endereço de rede privada não permitido.");
  }

  const records = await lookup(host, { all: true });
  if (!records.length || records.some((rec) => isPrivateIpAddress(rec.address))) {
    throw new Error("Não foi possível validar o domínio público informado.");
  }

  return parsed;
}

export function detectBoxOfficeFromUrl(rawUrl: string): string | null {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    for (const [domain, label] of BOX_OFFICE_BY_DOMAIN) {
      if (host.includes(domain)) return label;
    }
    return null;
  } catch {
    return null;
  }
}

async function safeFetchFollowingRedirects(
  initialUrl: string,
  acceptHeader: string,
): Promise<{ response: Response; finalUrl: string }> {
  let current = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const safeUrl = await assertSafePublicHttpsUrl(current);
    const response = await fetch(safeUrl.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        Accept: acceptHeader,
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.7",
        "User-Agent":
          "Mozilla/5.0 (compatible; ZayoraEventBot/1.0; +https://zayorapass.com.br)",
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("Redirecionamento inválido no link informado.");
      current = new URL(location, safeUrl).toString();
      continue;
    }

    return { response, finalUrl: safeUrl.toString() };
  }

  throw new Error("O link redirecionou vezes demais.");
}

async function readBodyLimited(
  response: Response,
  maxBytes: number,
): Promise<Buffer> {
  const reader = response.body?.getReader();
  if (!reader) return Buffer.alloc(0);

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Conteúdo remoto excedeu o limite de tamanho.");
      }
      chunks.push(value);
    }
  }
  return Buffer.concat(chunks);
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .trim();
}

function extractMetaContent(html: string, keys: string[]): string | null {
  const metaTagRegex = /<meta\s+[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = metaTagRegex.exec(html)) !== null) {
    const tag = match[0];
    const propMatch =
      /\b(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag);
    const contentMatch = /\bcontent\s*=\s*["']([^"']+)["']/i.exec(tag);
    if (!propMatch || !contentMatch) continue;
    const key = propMatch[1].toLowerCase().trim();
    if (keys.includes(key) && contentMatch[1].trim()) {
      return decodeHtmlEntities(contentMatch[1]);
    }
  }
  return null;
}

function cleanEventTitle(raw: string): string {
  return raw
    .replace(
      /\s*[-|·–—]\s*(Sympla|Ingresse|Ticketmaster|Eventim|Shotgun|Ticket360|Total Acesso|Blueticket|Zig\.tickets|Ingressos).*$/i,
      "",
    )
    .trim();
}

type JsonLdExtracted = {
  title?: string;
  description?: string;
  image?: string;
  dateIso?: string;
  venueName?: string;
  city?: string;
  state?: string;
};

function extractJsonLdEvent(html: string): JsonLdExtracted {
  const result: JsonLdExtracted = {};
  const scriptRegex =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const rawJson = match[1].trim();
      if (!rawJson) continue;
      const parsed = JSON.parse(rawJson);
      const candidates: unknown[] = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === "object" && "@graph" in parsed && Array.isArray((parsed as { "@graph": unknown[] })["@graph"])
          ? (parsed as { "@graph": unknown[] })["@graph"]
          : [parsed];

      for (const item of candidates) {
        if (!item || typeof item !== "object") continue;
        const rec = item as Record<string, unknown>;
        const typeVal = String(rec["@type"] ?? "");
        if (!/Event/i.test(typeVal)) continue;

        if (typeof rec.name === "string" && rec.name.trim()) {
          result.title = decodeHtmlEntities(rec.name);
        }
        if (typeof rec.description === "string" && rec.description.trim()) {
          result.description = decodeHtmlEntities(rec.description).slice(0, 500);
        }
        if (typeof rec.image === "string") {
          result.image = rec.image;
        } else if (Array.isArray(rec.image) && typeof rec.image[0] === "string") {
          result.image = rec.image[0];
        } else if (
          rec.image &&
          typeof rec.image === "object" &&
          typeof (rec.image as { url?: unknown }).url === "string"
        ) {
          result.image = (rec.image as { url: string }).url;
        }

        if (typeof rec.startDate === "string") {
          const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(rec.startDate.trim());
          if (isoMatch) result.dateIso = isoMatch[1];
        }

        if (rec.location && typeof rec.location === "object") {
          const loc = rec.location as Record<string, unknown>;
          if (typeof loc.name === "string" && loc.name.trim()) {
            result.venueName = decodeHtmlEntities(loc.name);
          }
          if (loc.address && typeof loc.address === "object") {
            const addr = loc.address as Record<string, unknown>;
            if (typeof addr.addressLocality === "string") {
              result.city = decodeHtmlEntities(addr.addressLocality);
            }
            if (typeof addr.addressRegion === "string") {
              const uf = addr.addressRegion.trim().toUpperCase();
              if (/^[A-Z]{2}$/.test(uf)) result.state = uf;
            }
          }
        }
        return result;
      }
    } catch {
      // Ignora blocos JSON-LD malformados
    }
  }

  return result;
}

function sniffImageMime(buf: Buffer): "image/png" | "image/jpeg" | "image/webp" | null {
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return "image/png";
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

/** Baixa uma imagem HTTPS oficial (validando SSRF e assinatura binária) e salva no R2/storage em `eventos/`. */
export async function downloadAndStoreEventCover(
  rawImageUrl: string,
): Promise<string | null> {
  try {
    const { response } = await safeFetchFollowingRedirects(
      rawImageUrl,
      "image/webp,image/png,image/jpeg,image/*;q=0.8",
    );
    if (!response.ok) return null;

    const buffer = await readBodyLimited(response, MAX_IMAGE_BYTES);
    const mime = sniffImageMime(buffer);
    if (!mime) return null;

    const saved = await saveUploadBuffer(buffer, mime, "eventos");
    return saved.ok ? saved.url : null;
  } catch {
    return null;
  }
}

/**
 * Extrai metadados e capa oficial (`og:image` / JSON-LD `Event`) a partir do link
 * oficial da bilheteria e armazena a capa no bucket do projeto (`eventos/`).
 */
export async function importOfficialEventFromUrl(
  rawUrl: string,
): Promise<ImportedEventMetadata> {
  const validated = await assertSafePublicHttpsUrl(rawUrl);
  const boxOffice = detectBoxOfficeFromUrl(validated.toString());

  const { response, finalUrl } = await safeFetchFollowingRedirects(
    validated.toString(),
    "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
  );

  if (!response.ok) {
    throw new Error(
      `A página da bilheteria retornou status HTTP ${response.status}.`,
    );
  }

  const htmlBuf = await readBodyLimited(response, MAX_HTML_BYTES);
  const html = htmlBuf.toString("utf8");

  const jsonLd = extractJsonLdEvent(html);
  const ogTitle = extractMetaContent(html, ["og:title", "twitter:title"]);
  const htmlTitleMatch = /<title[^>]*>([^<]+)<\/title>/i.exec(html);
  const rawTitle =
    jsonLd.title ??
    ogTitle ??
    (htmlTitleMatch ? decodeHtmlEntities(htmlTitleMatch[1]) : null);

  const ogDesc = extractMetaContent(html, [
    "og:description",
    "twitter:description",
    "description",
  ]);
  const ogImg =
    jsonLd.image ??
    extractMetaContent(html, [
      "og:image:secure_url",
      "og:image",
      "twitter:image",
      "twitter:image:src",
    ]);

  let storedImageUrl: string | null = null;
  if (ogImg) {
    try {
      const resolvedImg = new URL(ogImg, finalUrl).toString();
      storedImageUrl = await downloadAndStoreEventCover(resolvedImg);
    } catch {
      storedImageUrl = null;
    }
  }

  return {
    officialUrl: finalUrl,
    boxOffice: detectBoxOfficeFromUrl(finalUrl) ?? boxOffice,
    title: rawTitle ? cleanEventTitle(rawTitle).slice(0, 120) : null,
    description: (jsonLd.description ?? ogDesc)?.slice(0, 500) ?? null,
    dateIso: jsonLd.dateIso ?? null,
    venueName: jsonLd.venueName?.slice(0, 80) ?? null,
    city: jsonLd.city?.slice(0, 60) ?? null,
    state: jsonLd.state ?? null,
    imageUrl: storedImageUrl,
  };
}
