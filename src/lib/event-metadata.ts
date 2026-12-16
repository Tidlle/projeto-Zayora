import "server-only";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { BRAZIL_STATES, citiesForState } from "./brazil-locations";
import { EVENT_CATEGORIES, type EventCategory } from "./domain";
import { saveUploadBuffer } from "./uploads";

const MAX_HTML_BYTES = 1_500_000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 4;

const BOX_OFFICE_BY_DOMAIN: [string, string][] = [
  ["sympla.com.br", "Sympla"],
  ["sympla.com", "Sympla"],
  ["ingresse.com", "Ingresse"],
  ["ticketmaster.com.br", "Ticketmaster"],
  ["ticketmaster.com", "Ticketmaster"],
  ["eventim.com.br", "Eventim"],
  ["eventim.com", "Eventim"],
  ["shotgun.live", "Shotgun"],
  ["ticket360.com.br", "Ticket360"],
  ["ticket360.com", "Ticket360"],
  ["futebolcard.com", "Futebol Card"],
  ["totalacesso.com", "Total Acesso"],
  ["blueticket.com.br", "Blueticket"],
  ["blueticket.com", "Blueticket"],
  ["zig.tickets", "Zig.tickets"],
  ["guicheweb.com.br", "Guichê Web"],
  ["guicheweb.com", "Guichê Web"],
  ["uhuu.com", "Uhuu"],
  ["bilheteriadigital.com", "Bilheteria Digital"],
  ["ingressonacional.com.br", "Ingresso Nacional"],
  ["ingressonacional.com", "Ingresso Nacional"],
  ["ingresso.com", "Ingresso.com"],
  ["baladapp.com.br", "BaladAPP"],
  ["baladapp.com", "BaladAPP"],
  ["q2ingressos.com.br", "Q2 Ingressos"],
  ["q2ingressos.com", "Q2 Ingressos"],
  ["feverup.com", "Fever"],
];

export type ImportedEventMetadata = {
  officialUrl: string;
  boxOffice: string | null;
  title: string | null;
  description: string | null;
  dateIso: string | null;
  extraDatesIso: string[];
  category: EventCategory | null;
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
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error(
      "Informe o link oficial do evento na bilheteria (começando com https://).",
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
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
      if (host === domain || host.endsWith(`.${domain}`)) {
        return label;
      }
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

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  bull: "·",
  middot: "·",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  ordm: "º",
  ordf: "ª",
  deg: "°",
  aacute: "á",
  agrave: "à",
  acirc: "â",
  atilde: "ã",
  auml: "ä",
  eacute: "é",
  egrave: "è",
  ecirc: "ê",
  iacute: "í",
  igrave: "ì",
  icirc: "î",
  oacute: "ó",
  ograve: "ò",
  ocirc: "ô",
  otilde: "õ",
  ouml: "ö",
  uacute: "ú",
  ugrave: "ù",
  ucirc: "û",
  uuml: "ü",
  ccedil: "ç",
  ntilde: "ñ",
  Aacute: "Á",
  Agrave: "À",
  Acirc: "Â",
  Atilde: "Ã",
  Auml: "Ä",
  Eacute: "É",
  Egrave: "È",
  Ecirc: "Ê",
  Iacute: "Í",
  Icirc: "Î",
  Oacute: "Ó",
  Ocirc: "Ô",
  Otilde: "Õ",
  Uacute: "Ú",
  Ucirc: "Û",
  Uuml: "Ü",
  Ccedil: "Ç",
  Ntilde: "Ñ",
};

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : "";
    })
    .replace(/&([a-zA-Z]+);/g, (full, name: string) => {
      return NAMED_HTML_ENTITIES[name] ?? NAMED_HTML_ENTITIES[name.toLowerCase()] ?? full;
    })
    .replace(/\uFFFD/g, "")
    .trim();
}

function stripHtmlAndCleanText(input: string): string {
  const withBreaks = input
    .replace(/<\s*br\s*\/?>/gi, " ")
    .replace(/<\/\s*(?:p|div|li|h[1-6])\s*>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  return decodeHtmlEntities(withBreaks).replace(/\s+/g, " ").trim();
}

function foldAccents(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function extractMetaContent(html: string, keys: string[]): string | null {
  const wanted = new Set(keys.map((k) => k.toLowerCase()));
  const metaTagRegex = /<meta\s+[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = metaTagRegex.exec(html)) !== null) {
    const tag = match[0];
    const propMatch =
      /\b(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i.exec(tag);
    const contentMatch = /\bcontent\s*=\s*["']([^"']+)["']/i.exec(tag);
    if (!propMatch || !contentMatch) continue;
    const key = propMatch[1].toLowerCase().trim();
    if (wanted.has(key) && contentMatch[1].trim()) {
      return stripHtmlAndCleanText(contentMatch[1]);
    }
  }
  return null;
}

function extractLinkHref(html: string, relValues: string[]): string | null {
  const wanted = new Set(relValues.map((r) => r.toLowerCase()));
  const linkRegex = /<link\s+[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = linkRegex.exec(html)) !== null) {
    const tag = match[0];
    const relMatch = /\brel\s*=\s*["']([^"']+)["']/i.exec(tag);
    const hrefMatch = /\bhref\s*=\s*["']([^"']+)["']/i.exec(tag);
    if (!relMatch || !hrefMatch) continue;
    if (wanted.has(relMatch[1].toLowerCase().trim()) && hrefMatch[1].trim()) {
      return decodeHtmlEntities(hrefMatch[1]);
    }
  }
  return null;
}

function cleanEventTitle(raw: string): string {
  return stripHtmlAndCleanText(raw)
    .replace(/^(?:Ingressos?\s+para|Comprar\s+ingressos?\s*[-:|–—])\s*/i, "")
    .replace(
      /\s*[-|·–—]\s*(Sympla|Ingresse|Ticketmaster(?:\s+Brasil)?|Eventim(?:\s+Brasil)?|Shotgun|Ticket360|Total\s*Acesso|Blueticket|Zig\.tickets|Guich[eê]\s*Web|Uhuu!?|Bilheteria\s*Digital|Ingresso\.com|Ingresso\s*Nacional|BaladAPP|Q2\s*Ingressos|Futebol\s*Card|Fever|Ingressos?)\b.*$/i,
      "",
    )
    .trim();
}

/* ---------------------------------------------------------------------------
 * Normalização de datas (ISO YYYY-MM-DD + múltiplas datas de festival)
 * ------------------------------------------------------------------------- */

const PT_MONTHS: Record<string, string> = {
  jan: "01",
  janeiro: "01",
  fev: "02",
  fevereiro: "02",
  mar: "03",
  marco: "03",
  abr: "04",
  abril: "04",
  mai: "05",
  maio: "05",
  jun: "06",
  junho: "06",
  jul: "07",
  julho: "07",
  ago: "08",
  agosto: "08",
  set: "09",
  setembro: "09",
  out: "10",
  outubro: "10",
  nov: "11",
  novembro: "11",
  dez: "12",
  dezembro: "12",
};

function isValidIsoDate(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 2020 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

const brIsoDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function formatDateInBrazilIso(date: Date): string {
  return brIsoDateFormatter.format(date);
}

function parseSingleIsoDate(raw: unknown): string | null {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const text = String(raw).trim();
  if (!text) return null;

  // Se vier um timestamp UTC explícito com horário diferente de 00:00Z (ex.: 2027-05-23T01:00:00Z = 22h BRT do dia 22), converte para America/Sao_Paulo.
  if (
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text) &&
    /(?:Z|[+-]00:?00)$/i.test(text) &&
    !/T00:00(?::00(?:\.0+)?)?(?:Z|[+-]00:?00)$/i.test(text)
  ) {
    const utcDate = new Date(text);
    if (!Number.isNaN(utcDate.getTime())) {
      const candidate = formatDateInBrazilIso(utcDate);
      if (isValidIsoDate(candidate)) return candidate;
    }
  }

  const isoPrefix = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (isoPrefix) {
    const candidate = `${isoPrefix[1]}-${isoPrefix[2]}-${isoPrefix[3]}`;
    return isValidIsoDate(candidate) ? candidate : null;
  }

  const brSlash = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(text);
  if (brSlash) {
    const candidate = `${brSlash[3]}-${brSlash[2].padStart(2, "0")}-${brSlash[1].padStart(2, "0")}`;
    return isValidIsoDate(candidate) ? candidate : null;
  }

  if (typeof raw === "number" || /^\d{10,13}$/.test(text)) {
    const num = Number(text);
    const ms = num < 10_000_000_000 ? num * 1000 : num;
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      const candidate = formatDateInBrazilIso(d);
      return isValidIsoDate(candidate) ? candidate : null;
    }
  }

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) {
    const candidate = formatDateInBrazilIso(parsed);
    return isValidIsoDate(candidate) ? candidate : null;
  }

  return null;
}

function extractHourFromRawDate(raw: unknown): number | null {
  if (typeof raw !== "string") return null;
  const m = /T(\d{2}):(\d{2})/.exec(raw.trim());
  if (!m) return null;
  return Number(m[1]) + Number(m[2]) / 60;
}

/**
 * Expande um intervalo `startDate`..`endDate` em dias de evento (YYYY-MM-DD).
 * Evita criar um 2º dia artificial em festas noturnas que viram a madrugada
 * (ex.: sábado 22h até domingo 06h = apenas sábado).
 */
function expandDateSpan(rawStart: unknown, rawEnd: unknown): string[] {
  const startIso = parseSingleIsoDate(rawStart);
  if (!startIso) return [];

  const endIso = parseSingleIsoDate(rawEnd);
  if (!endIso || endIso <= startIso) return [startIso];

  const startUtc = new Date(`${startIso}T00:00:00Z`).getTime();
  const endUtc = new Date(`${endIso}T00:00:00Z`).getTime();
  const diffDays = Math.round((endUtc - startUtc) / 86_400_000);

  if (diffDays <= 0 || diffDays > 14) return [startIso];

  const endHour = extractHourFromRawDate(rawEnd);
  // Se o término é de madrugada/manhã cedo (< 10h), esse dia final é apenas o encerramento da noite anterior.
  const effectiveDiffDays =
    endHour !== null && endHour < 10 ? diffDays - 1 : diffDays;

  if (effectiveDiffDays <= 0) return [startIso];

  // Também checa duração real em horas quando ambos possuem timestamp completo.
  if (typeof rawStart === "string" && typeof rawEnd === "string" && rawStart.includes("T") && rawEnd.includes("T")) {
    const tStart = new Date(rawStart).getTime();
    const tEnd = new Date(rawEnd).getTime();
    if (!Number.isNaN(tStart) && !Number.isNaN(tEnd)) {
      const hours = (tEnd - tStart) / 3_600_000;
      if (hours > 0 && hours < 18 && diffDays === 1) {
        return [startIso];
      }
    }
  }

  const dates: string[] = [];
  for (let i = 0; i <= effectiveDiffDays; i++) {
    const d = new Date(startUtc + i * 86_400_000).toISOString().slice(0, 10);
    if (isValidIsoDate(d)) dates.push(d);
  }
  return dates;
}

/** Extrai datas em português do texto (ex.: "20, 21 e 22 de março de 2027", "15/11/2026"). */
function extractDatesFromPortugueseText(text: string): string[] {
  if (!text) return [];
  const folded = foldAccents(text);
  const found: string[] = [];

  // Padrão 1: "20, 21 e 22 de marco de 2027" ou "20 a 22 de marco de 2027" ou "20 de marco de 2027"
  const multiPtRegex =
    /\b(\d{1,2})(?:\s*(?:,|e|a|ate|-|–)\s*(\d{1,2}))?(?:\s*(?:,|e|a|ate|-|–)\s*(\d{1,2}))?\s+de\s+([a-z]{3,9})\.?\s+(?:de\s+)?(20\d{2})\b/g;
  let m: RegExpExecArray | null;
  while ((m = multiPtRegex.exec(folded)) !== null) {
    const month = PT_MONTHS[m[4]];
    if (!month) continue;
    const year = m[5];
    const segment = m[0];
    const isRange = /\b\d{1,2}\s+(?:a|ate)\s+\d{1,2}\b/.test(segment) && !m[3];
    const d1 = Number(m[1]);
    const d2 = m[2] ? Number(m[2]) : null;
    const d3 = m[3] ? Number(m[3]) : null;

    if (isRange && d2 !== null && d2 > d1 && d2 - d1 <= 10) {
      for (let day = d1; day <= d2; day++) {
        const iso = `${year}-${month}-${String(day).padStart(2, "0")}`;
        if (isValidIsoDate(iso)) found.push(iso);
      }
    } else {
      for (const day of [d1, d2, d3]) {
        if (day === null) continue;
        const iso = `${year}-${month}-${String(day).padStart(2, "0")}`;
        if (isValidIsoDate(iso)) found.push(iso);
      }
    }
    if (found.length) return Array.from(new Set(found)).sort();
  }

  // Padrão 2: "DD/MM/YYYY" (com possível intervalo "DD/MM/YYYY a DD/MM/YYYY")
  const slashRegex = /\b(\d{1,2})\/(\d{1,2})\/(20\d{2})\b/g;
  while ((m = slashRegex.exec(folded)) !== null) {
    const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    if (isValidIsoDate(iso)) found.push(iso);
    if (found.length >= 6) break;
  }

  return Array.from(new Set(found)).sort();
}

/* ---------------------------------------------------------------------------
 * Normalização de Estado (UF) e Cidade (alinhado a src/lib/brazil-locations.ts)
 * ------------------------------------------------------------------------- */

const UF_SET = new Set(BRAZIL_STATES.map((s) => s.uf));

const STATE_NAME_TO_UF = new Map<string, string>(
  BRAZIL_STATES.flatMap((s) => [
    [foldAccents(s.name), s.uf],
    [`estado de ${foldAccents(s.name)}`, s.uf],
    [`estado do ${foldAccents(s.name)}`, s.uf],
    [`estado da ${foldAccents(s.name)}`, s.uf],
  ]),
);

function parseUfToken(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .replace(/^BR[-_\s]+/i, "")
    .trim();
  if (!cleaned) return null;

  const upper = cleaned.toUpperCase();
  if (UF_SET.has(upper)) return upper;

  const byName = STATE_NAME_TO_UF.get(foldAccents(cleaned));
  if (byName) return byName;

  return null;
}

/** Separa strings combinadas como "São Paulo - SP", "Rio de Janeiro/RJ", "Curitiba, PR" ou "Campinas (SP)". */
function splitCityAndUfFromText(raw: string): {
  cityPart: string | null;
  ufPart: string | null;
} {
  const cleaned = stripHtmlAndCleanText(raw)
    .replace(/\s*[-–—,]\s*Brasil$/i, "")
    .replace(/\s*\(Brasil\)$/i, "")
    .trim();
  if (!cleaned) return { cityPart: null, ufPart: null };

  const suffixMatch =
    /^(.+?)\s*(?:[-–—/|,]|\()\s*([A-Za-zÀ-ÿ\s]{2,22})\)?$/.exec(cleaned);
  if (suffixMatch) {
    const maybeUf = parseUfToken(suffixMatch[2]);
    if (maybeUf) {
      const left = suffixMatch[1].trim();
      // Se o lado esquerdo tiver múltiplos trechos (ex.: "Av. X, 100 - Centro, São Paulo"), pega o trecho final da cidade.
      const lastCommaOrDash = left
        .split(/\s*[-–—]\s*|\s*,\s*/)
        .map((p) => p.trim())
        .filter((p) => p.length >= 2 && !/^\d+$/.test(p));
      const candidateCity = lastCommaOrDash.at(-1) ?? left;
      return { cityPart: candidateCity, ufPart: maybeUf };
    }
  }

  return { cityPart: cleaned, ufPart: null };
}

function matchPresetCity(
  rawCity: string,
  uf?: string | null,
): { canonicalCity: string; inferredUf: string } | null {
  const target = foldAccents(rawCity);
  if (!target || target.length < 2) return null;

  if (uf && UF_SET.has(uf)) {
    const cities = citiesForState(uf);
    for (const preset of cities) {
      const foldedPreset = foldAccents(preset);
      if (
        foldedPreset === target ||
        foldedPreset.replace(/\s*\([^)]*\)/g, "").trim() === target
      ) {
        return { canonicalCity: preset, inferredUf: uf };
      }
    }
  }

  const matches: { canonicalCity: string; inferredUf: string }[] = [];
  for (const st of BRAZIL_STATES) {
    for (const preset of st.cities) {
      const foldedPreset = foldAccents(preset);
      if (
        foldedPreset === target ||
        foldedPreset.replace(/\s*\([^)]*\)/g, "").trim() === target
      ) {
        matches.push({ canonicalCity: preset, inferredUf: st.uf });
      }
    }
  }

  if (matches.length === 1) return matches[0];
  if (uf) {
    const inUf = matches.find((m) => m.inferredUf === uf);
    if (inUf) return inUf;
  }
  return matches[0] ?? null;
}

/** Procura um padrão "Cidade - UF" ou "Cidade/UF" em textos de título/descrição/endereço. */
function extractCityUfFromFreeText(
  text: string,
): { city: string; state: string } | null {
  if (!text) return null;
  const cleaned = stripHtmlAndCleanText(text);

  const ufPattern = Array.from(UF_SET).join("|");
  const explicitRegex = new RegExp(
    `([A-ZÀ-Ú][A-Za-zÀ-ÿ'’-]+(?:\\s+(?:d[aeo]s?|e|[A-ZÀ-Ú][A-Za-zÀ-ÿ'’-]+)){0,4})\\s*(?:\\/|\\s[-–—]\\s|,\\s*)(${ufPattern})(?=$|[^A-Za-zÀ-ÿ])`,
    "g",
  );

  let match: RegExpExecArray | null;
  while ((match = explicitRegex.exec(cleaned)) !== null) {
    const phrase = match[1].trim();
    const uf = match[2].toUpperCase();
    if (!UF_SET.has(uf)) continue;

    // Testa do sufixo completo até a última palavra para isolar a cidade exata (ex.: "Live Belo Horizonte" -> "Belo Horizonte")
    const words = phrase.split(/\s+/);
    for (let start = 0; start < words.length; start++) {
      if (/^(?:d[aeo]s?|e)$/i.test(words[start])) continue;
      const subCandidate = words.slice(start).join(" ");
      const preset = matchPresetCity(subCandidate, uf);
      if (preset) {
        return { city: preset.canonicalCity, state: uf };
      }
    }

    if (
      phrase.length >= 3 &&
      phrase.length <= 36 &&
      words.length <= 4 &&
      !/\b(?:ingressos?|evento|show|festival|data|local|horario|abertura|turne|festa)\b/i.test(
        phrase,
      )
    ) {
      return { city: phrase, state: uf };
    }
  }

  return null;
}

export function normalizeBrazilLocation(input: {
  rawCity?: string | null;
  rawState?: string | null;
  rawAddressText?: string | null;
  fallbackText?: string | null;
}): { city: string | null; state: string | null } {
  let state = parseUfToken(input.rawState);
  let cityCandidate: string | null = null;

  if (input.rawCity) {
    const split = splitCityAndUfFromText(input.rawCity);
    if (!state && split.ufPart) state = split.ufPart;
    cityCandidate = split.cityPart;
  }

  if ((!cityCandidate || !state) && input.rawAddressText) {
    const fromAddr =
      extractCityUfFromFreeText(input.rawAddressText) ??
      (() => {
        const split = splitCityAndUfFromText(input.rawAddressText!);
        return split.cityPart && split.ufPart
          ? { city: split.cityPart, state: split.ufPart }
          : null;
      })();
    if (fromAddr) {
      if (!cityCandidate) cityCandidate = fromAddr.city;
      if (!state) state = fromAddr.state;
    }
  }

  if (cityCandidate) {
    // Evita tratar códigos postais ou "Brasil" como cidade
    if (/^(?:brasil|brazil|\d{5}-?\d{3})$/i.test(cityCandidate.trim())) {
      cityCandidate = null;
    }
  }

  if (cityCandidate) {
    const preset = matchPresetCity(cityCandidate, state);
    if (preset) {
      return {
        city: preset.canonicalCity,
        state: state ?? preset.inferredUf,
      };
    }
  }

  if ((!cityCandidate || !state) && input.fallbackText) {
    const fromText = extractCityUfFromFreeText(input.fallbackText);
    if (fromText) {
      if (!cityCandidate) cityCandidate = fromText.city;
      if (!state) state = fromText.state;
    }
  }

  if (cityCandidate) {
    const preset = matchPresetCity(cityCandidate, state);
    if (preset) {
      return {
        city: preset.canonicalCity,
        state: state ?? preset.inferredUf,
      };
    }
  }

  return {
    city: cityCandidate ? cityCandidate.slice(0, 60) : null,
    state: state && UF_SET.has(state) ? state : null,
  };
}

/* ---------------------------------------------------------------------------
 * Inferência de categoria (src/lib/domain.ts -> EVENT_CATEGORIES)
 * ------------------------------------------------------------------------- */

export function inferEventCategory(input: {
  schemaTypes?: string[];
  title?: string | null;
  description?: string | null;
  venueName?: string | null;
  boxOffice?: string | null;
  extraDatesCount?: number;
}): EventCategory {
  const typesJoined = (input.schemaTypes ?? []).join(" ").toLowerCase();
  const titleFolded = foldAccents(input.title ?? "");
  const venueFolded = foldAccents(input.venueName ?? "");
  const descFolded = foldAccents((input.description ?? "").slice(0, 350));
  const combined = `${titleFolded} ${venueFolded} ${descFolded}`;
  const extraCount = input.extraDatesCount ?? 0;

  if (/\bfestival\b/i.test(typesJoined)) return "FESTIVAL";
  if (/\bsportsevent\b/i.test(typesJoined) || input.boxOffice === "Futebol Card") {
    return "ESPORTE";
  }
  if (/\b(?:theaterevent|comedyevent|danceevent)\b/i.test(typesJoined)) {
    return "TEATRO";
  }

  if (
    /\b(?:festival|lollapalooza|rock in rio|the town|tomorrowland|primavera sound|xxxperience|so track boa|ultra brasil|cena 2k|planeta atlantida|planeta brasil|joao rock|villa mix)\b/.test(
      combined,
    )
  ) {
    return "FESTIVAL";
  }

  if (
    /\b(?:futebol|campeonato|brasileirao|libertadores|copa do brasil|sul-americana|rodada|ufc|mma|boxe|corrida|maratona|grand prix|formula 1|nba|superliga|volei|basquete|tenis)\b/.test(
      combined,
    )
  ) {
    return "ESPORTE";
  }

  if (
    /\b(?:teatro|musical|stand[\s-]?up|comedia|espetaculo|peca teatral|orquestra|sinfonica|opera|bale|ballet|monologo|broadway|humor)\b/.test(
      combined,
    )
  ) {
    return "TEATRO";
  }

  if (extraCount >= 1 && !/\b(?:congresso|curso|workshop|seminario|feira)\b/.test(combined)) {
    if (extraCount >= 2 || /\b(?:passaporte|line[\s-]?up|palcos)\b/.test(combined)) {
      return "FESTIVAL";
    }
  }

  if (
    /\b(?:festa|club|rave|all night long|open bar|sunset|afterparty|baile|balada|eletronica|techno|house music|long set|carnaval|bloco|reveillon)\b/.test(
      combined,
    ) ||
    input.boxOffice === "Shotgun" ||
    input.boxOffice === "Zig.tickets" ||
    input.boxOffice === "BaladAPP"
  ) {
    return "FESTA";
  }

  if (
    /\b(?:congresso|workshop|curso|palestra|seminario|feira|exposicao|imersao|meetup|summit|conferencia|simposio)\b/.test(
      combined,
    ) &&
    !/\b(?:show|turne|musica|concerto)\b/.test(combined)
  ) {
    return "OUTROS";
  }

  if (
    /\bmusicevent\b/i.test(typesJoined) ||
    /\b(?:show|turne|tour|ao vivo|live|acustico|concerto|tributo)\b/.test(combined)
  ) {
    return "SHOW";
  }

  const validDefault: EventCategory = "SHOW";
  return EVENT_CATEGORIES.some((c) => c.value === validDefault)
    ? validDefault
    : "OUTROS";
}

/* ---------------------------------------------------------------------------
 * Extração JSON-LD (Event, MusicEvent, Festival, @graph, subEvent, location)
 * ------------------------------------------------------------------------- */

type JsonLdExtracted = {
  schemaTypes: string[];
  title?: string;
  description?: string;
  image?: string;
  datesIso: string[];
  venueName?: string;
  city?: string;
  state?: string;
  addressText?: string;
  organizerName?: string;
};

function collectJsonLdObjects(node: unknown, acc: Record<string, unknown>[]) {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdObjects(item, acc);
    return;
  }
  if (typeof node !== "object") return;

  const rec = node as Record<string, unknown>;
  acc.push(rec);

  if (Array.isArray(rec["@graph"])) {
    collectJsonLdObjects(rec["@graph"], acc);
  }
  if (rec.mainEntity) {
    collectJsonLdObjects(rec.mainEntity, acc);
  }
  if (Array.isArray(rec.itemListElement)) {
    for (const el of rec.itemListElement) {
      if (el && typeof el === "object" && "item" in (el as Record<string, unknown>)) {
        collectJsonLdObjects((el as Record<string, unknown>).item, acc);
      } else {
        collectJsonLdObjects(el, acc);
      }
    }
  }
}

function getSchemaTypes(rec: Record<string, unknown>): string[] {
  const raw = rec["@type"];
  if (typeof raw === "string") return [raw.trim()];
  if (Array.isArray(raw)) {
    return raw
      .filter((t): t is string => typeof t === "string")
      .map((t) => t.trim());
  }
  return [];
}

function isEventSchemaNode(types: string[]): boolean {
  return types.some((t) => /(?:Event|Festival)$/i.test(t) || /\b(?:Event|Festival)\b/i.test(t));
}

function extractImageFromField(raw: unknown): string | undefined {
  if (typeof raw === "string" && raw.trim()) {
    return decodeHtmlEntities(raw.trim());
  }
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const found = extractImageFromField(item);
      if (found) return found;
    }
    return undefined;
  }
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.url === "string" && obj.url.trim()) {
      return decodeHtmlEntities(obj.url.trim());
    }
    if (typeof obj.contentUrl === "string" && obj.contentUrl.trim()) {
      return decodeHtmlEntities(obj.contentUrl.trim());
    }
  }
  return undefined;
}

function extractLocationFromField(
  rawLoc: unknown,
): Pick<JsonLdExtracted, "venueName" | "city" | "state" | "addressText"> {
  const out: Pick<JsonLdExtracted, "venueName" | "city" | "state" | "addressText"> = {};
  if (!rawLoc) return out;

  if (typeof rawLoc === "string") {
    const cleaned = stripHtmlAndCleanText(rawLoc);
    if (cleaned) out.addressText = cleaned;
    return out;
  }

  if (Array.isArray(rawLoc)) {
    for (const item of rawLoc) {
      const candidate = extractLocationFromField(item);
      if (!out.venueName && candidate.venueName) out.venueName = candidate.venueName;
      if (!out.city && candidate.city) out.city = candidate.city;
      if (!out.state && candidate.state) out.state = candidate.state;
      if (!out.addressText && candidate.addressText) {
        out.addressText = candidate.addressText;
      }
    }
    return out;
  }

  if (typeof rawLoc !== "object") return out;
  const loc = rawLoc as Record<string, unknown>;

  if (typeof loc.name === "string" && loc.name.trim()) {
    const name = stripHtmlAndCleanText(loc.name);
    if (name && !/^(?:online|evento online|a definir)$/i.test(name)) {
      out.venueName = name;
    }
  }

  const addr = loc.address;
  if (typeof addr === "string" && addr.trim()) {
    out.addressText = stripHtmlAndCleanText(addr);
  } else if (addr && typeof addr === "object") {
    const addrObj = Array.isArray(addr)
      ? (addr[0] as Record<string, unknown> | undefined)
      : (addr as Record<string, unknown>);

    if (addrObj) {
      if (typeof addrObj.addressLocality === "string" && addrObj.addressLocality.trim()) {
        out.city = stripHtmlAndCleanText(addrObj.addressLocality);
      }
      if (typeof addrObj.addressRegion === "string" && addrObj.addressRegion.trim()) {
        out.state = stripHtmlAndCleanText(addrObj.addressRegion);
      }
      const parts = [
        typeof addrObj.streetAddress === "string" ? addrObj.streetAddress : "",
        typeof addrObj.addressLocality === "string" ? addrObj.addressLocality : "",
        typeof addrObj.addressRegion === "string" ? addrObj.addressRegion : "",
      ]
        .map((p) => stripHtmlAndCleanText(p))
        .filter(Boolean);
      if (parts.length) {
        out.addressText = parts.join(", ");
      }
    }
  }

  return out;
}

function extractDatesFromEventNode(rec: Record<string, unknown>): string[] {
  const dates: string[] = [];

  dates.push(...expandDateSpan(rec.startDate, rec.endDate));

  const subRaw = rec.subEvent ?? rec.subEvents;
  const subs = Array.isArray(subRaw) ? subRaw : subRaw ? [subRaw] : [];
  for (const sub of subs) {
    if (!sub || typeof sub !== "object") continue;
    const subRec = sub as Record<string, unknown>;
    dates.push(...expandDateSpan(subRec.startDate, subRec.endDate));
  }

  return Array.from(new Set(dates)).sort();
}

function extractJsonLdEvent(html: string): JsonLdExtracted {
  const result: JsonLdExtracted = { schemaTypes: [], datesIso: [] };
  const scriptRegex =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  const eventNodes: Record<string, unknown>[] = [];

  while ((match = scriptRegex.exec(html)) !== null) {
    const rawJson = match[1]
      .trim()
      .replace(/^<!--/, "")
      .replace(/-->$/, "")
      .trim();
    if (!rawJson) continue;

    try {
      const parsed = JSON.parse(rawJson);
      const objects: Record<string, unknown>[] = [];
      collectJsonLdObjects(parsed, objects);
      for (const obj of objects) {
        if (isEventSchemaNode(getSchemaTypes(obj))) {
          eventNodes.push(obj);
        }
      }
    } catch {
      // Ignora blocos JSON-LD malformados
    }
  }

  for (const rec of eventNodes) {
    const types = getSchemaTypes(rec);
    for (const t of types) {
      if (!result.schemaTypes.includes(t)) result.schemaTypes.push(t);
    }

    if (!result.title) {
      const rawName =
        typeof rec.name === "string"
          ? rec.name
          : typeof rec.headline === "string"
            ? rec.headline
            : null;
      if (rawName && rawName.trim()) {
        result.title = stripHtmlAndCleanText(rawName);
      }
    }

    if (!result.description && typeof rec.description === "string" && rec.description.trim()) {
      const cleanedDesc = stripHtmlAndCleanText(rec.description);
      if (cleanedDesc) result.description = cleanedDesc.slice(0, 500);
    }

    if (!result.image) {
      const img = extractImageFromField(rec.image);
      if (img) result.image = img;
    }

    const nodeDates = extractDatesFromEventNode(rec);
    for (const d of nodeDates) {
      if (!result.datesIso.includes(d)) result.datesIso.push(d);
    }

    const loc = extractLocationFromField(rec.location);
    if (!result.venueName && loc.venueName) result.venueName = loc.venueName;
    if (!result.city && loc.city) result.city = loc.city;
    if (!result.state && loc.state) result.state = loc.state;
    if (!result.addressText && loc.addressText) result.addressText = loc.addressText;

    if (!result.organizerName && rec.organizer && typeof rec.organizer === "object") {
      const org = Array.isArray(rec.organizer)
        ? (rec.organizer[0] as Record<string, unknown> | undefined)
        : (rec.organizer as Record<string, unknown>);
      if (org && typeof org.name === "string" && org.name.trim()) {
        result.organizerName = stripHtmlAndCleanText(org.name);
      }
    }
  }

  result.datesIso.sort();
  return result;
}

/* ---------------------------------------------------------------------------
 * Fallback leve para dados hidratados de SPAs (__NEXT_DATA__ / <time>)
 * ------------------------------------------------------------------------- */

type SpaFallbackExtracted = {
  dateIso?: string;
  extraDatesIso?: string[];
  venueName?: string;
  city?: string;
  state?: string;
};

function extractNextDataFallback(html: string): SpaFallbackExtracted {
  const out: SpaFallbackExtracted = {};
  const nextScript =
    /<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(html);
  if (!nextScript) return out;

  try {
    const parsed = JSON.parse(nextScript[1].trim());
    const queue: unknown[] = [parsed];
    let visited = 0;
    const dates: string[] = [];

    while (queue.length > 0 && visited < 400) {
      const cur = queue.shift();
      visited++;
      if (!cur || typeof cur !== "object") continue;
      if (Array.isArray(cur)) {
        for (const item of cur.slice(0, 30)) queue.push(item);
        continue;
      }

      const rec = cur as Record<string, unknown>;
      for (const key of ["startDate", "start_date", "eventDate", "dateStart", "startsAt"]) {
        if (rec[key]) {
          const d = parseSingleIsoDate(rec[key]);
          if (d && !dates.includes(d)) dates.push(d);
        }
      }
      if (!out.venueName) {
        for (const key of ["venueName", "placeName", "locationName"]) {
          if (typeof rec[key] === "string" && (rec[key] as string).trim()) {
            out.venueName = stripHtmlAndCleanText(rec[key] as string);
            break;
          }
        }
        if (!out.venueName && rec.venue && typeof rec.venue === "object") {
          const v = rec.venue as Record<string, unknown>;
          if (typeof v.name === "string" && v.name.trim()) {
            out.venueName = stripHtmlAndCleanText(v.name);
          }
          if (!out.city && typeof v.city === "string" && v.city.trim()) {
            out.city = stripHtmlAndCleanText(v.city);
          }
          if (!out.state && typeof v.state === "string" && v.state.trim()) {
            out.state = stripHtmlAndCleanText(v.state);
          }
        }
      }
      if (!out.city && typeof rec.city === "string" && rec.city.trim()) {
        out.city = stripHtmlAndCleanText(rec.city);
      }
      if (!out.state && typeof rec.state === "string" && rec.state.trim()) {
        out.state = stripHtmlAndCleanText(rec.state);
      }

      for (const val of Object.values(rec)) {
        if (val && typeof val === "object") queue.push(val);
      }
    }

    dates.sort();
    if (dates.length > 0) {
      out.dateIso = dates[0];
      out.extraDatesIso = dates.slice(1);
    }
  } catch {
    // Ignora JSON inválido
  }

  return out;
}

function extractTimeTagDates(html: string): string[] {
  const timeRegex = /<time\s+[^>]*datetime=["']([^"']+)["'][^>]*>/gi;
  const dates: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = timeRegex.exec(html)) !== null) {
    const iso = parseSingleIsoDate(match[1]);
    if (iso && !dates.includes(iso)) dates.push(iso);
    if (dates.length >= 6) break;
  }
  return dates.sort();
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

function decodeHtmlBuffer(buf: Buffer, contentType: string | null): string {
  const ct = (contentType ?? "").toLowerCase();
  if (ct.includes("iso-8859-1") || ct.includes("windows-1252") || ct.includes("latin1")) {
    return buf.toString("latin1");
  }
  return buf.toString("utf8");
}

export type ParsedHtmlEventMetadata = Omit<ImportedEventMetadata, "imageUrl"> & {
  rawImageUrl: string | null;
};

/** Extrai todos os metadados estruturados de uma página HTML de bilheteria (puro, sem rede). */
export function parseEventMetadataFromHtml(
  html: string,
  finalUrl: string,
  initialBoxOffice?: string | null,
): ParsedHtmlEventMetadata {
  const jsonLd = extractJsonLdEvent(html);
  const spaFallback =
    !jsonLd.datesIso.length || !jsonLd.city || !jsonLd.venueName
      ? extractNextDataFallback(html)
      : {};

  // Título
  const ogTitle = extractMetaContent(html, [
    "og:title",
    "twitter:title",
    "name",
  ]);
  const htmlTitleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const h1Match = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  const rawTitle =
    jsonLd.title ??
    ogTitle ??
    (htmlTitleMatch ? stripHtmlAndCleanText(htmlTitleMatch[1]) : null) ??
    (h1Match ? stripHtmlAndCleanText(h1Match[1]) : null);

  const cleanedTitle = rawTitle ? cleanEventTitle(rawTitle).slice(0, 120) : null;

  // Descrição
  const ogDesc = extractMetaContent(html, [
    "og:description",
    "twitter:description",
    "description",
  ]);
  const description = (jsonLd.description ?? ogDesc)?.slice(0, 500) ?? null;

  // Bilheteria oficial
  const ogSiteName = extractMetaContent(html, [
    "og:site_name",
    "application-name",
  ]);
  const boxOffice =
    detectBoxOfficeFromUrl(finalUrl) ??
    initialBoxOffice ??
    (ogSiteName && ogSiteName.length <= 40 ? ogSiteName : null);

  // Datas (JSON-LD -> meta tags -> __NEXT_DATA__ -> <time> -> texto em PT-BR)
  let allDates: string[] = [...jsonLd.datesIso];

  if (allDates.length === 0) {
    const metaStart = extractMetaContent(html, [
      "event:start_time",
      "og:event:start_time",
      "startdate",
      "ev:startdate",
    ]);
    const metaEnd = extractMetaContent(html, [
      "event:end_time",
      "og:event:end_time",
      "enddate",
      "ev:enddate",
    ]);
    if (metaStart) {
      allDates = expandDateSpan(metaStart, metaEnd);
    }
  }

  if (allDates.length === 0 && spaFallback.dateIso) {
    allDates = [spaFallback.dateIso, ...(spaFallback.extraDatesIso ?? [])];
  }

  if (allDates.length === 0) {
    allDates = extractTimeTagDates(html);
  }

  if (allDates.length === 0) {
    allDates = extractDatesFromPortugueseText(
      `${rawTitle ?? ""} ${ogDesc ?? ""}`,
    );
  }

  const uniqueDates = Array.from(new Set(allDates)).sort();
  const dateIso = uniqueDates[0] ?? null;
  const extraDatesIso = uniqueDates.slice(1);

  // Local / Cidade / Estado (UF)
  const metaCity = extractMetaContent(html, [
    "addresslocality",
    "og:locality",
    "place:location:locality",
  ]);
  const metaState = extractMetaContent(html, [
    "addressregion",
    "og:region",
    "place:location:region",
  ]);

  const rawVenue = jsonLd.venueName ?? spaFallback.venueName ?? null;
  const normalizedLoc = normalizeBrazilLocation({
    rawCity: jsonLd.city ?? metaCity ?? spaFallback.city ?? null,
    rawState: jsonLd.state ?? metaState ?? spaFallback.state ?? null,
    rawAddressText: jsonLd.addressText ?? rawVenue,
    fallbackText: `${rawTitle ?? ""} · ${ogDesc ?? ""}`,
  });

  // Se o venueName era apenas "Cidade - UF", não duplica como nome de arena
  let venueName = rawVenue ? rawVenue.slice(0, 80) : null;
  if (
    venueName &&
    normalizedLoc.city &&
    foldAccents(venueName) === foldAccents(normalizedLoc.city)
  ) {
    venueName = null;
  }

  // Categoria inferida
  const category = inferEventCategory({
    schemaTypes: jsonLd.schemaTypes,
    title: cleanedTitle,
    description,
    venueName,
    boxOffice,
    extraDatesCount: extraDatesIso.length,
  });

  // Capa oficial
  const rawImageUrl =
    jsonLd.image ??
    extractMetaContent(html, [
      "og:image:secure_url",
      "og:image",
      "og:image:url",
      "twitter:image",
      "twitter:image:src",
      "image",
    ]) ??
    extractLinkHref(html, ["image_src"]);

  return {
    officialUrl: finalUrl,
    boxOffice,
    title: cleanedTitle,
    description,
    dateIso,
    extraDatesIso,
    category,
    venueName,
    city: normalizedLoc.city,
    state: normalizedLoc.state,
    rawImageUrl,
  };
}

/**
 * Extrai metadados completos e capa oficial (`og:image` / JSON-LD `Event` / `Festival`)
 * a partir do link oficial da bilheteria e armazena a capa no bucket do projeto (`eventos/`).
 */
export async function importOfficialEventFromUrl(
  rawUrl: string,
): Promise<ImportedEventMetadata> {
  const validated = await assertSafePublicHttpsUrl(rawUrl);
  const initialBoxOffice = detectBoxOfficeFromUrl(validated.toString());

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
  const html = decodeHtmlBuffer(htmlBuf, response.headers.get("content-type"));

  const parsed = parseEventMetadataFromHtml(html, finalUrl, initialBoxOffice);

  let storedImageUrl: string | null = null;
  if (parsed.rawImageUrl) {
    try {
      const resolvedImg = new URL(parsed.rawImageUrl, finalUrl).toString();
      storedImageUrl = await downloadAndStoreEventCover(resolvedImg);
    } catch {
      storedImageUrl = null;
    }
  }

  return {
    officialUrl: parsed.officialUrl,
    boxOffice: parsed.boxOffice,
    title: parsed.title,
    description: parsed.description,
    dateIso: parsed.dateIso,
    extraDatesIso: parsed.extraDatesIso,
    category: parsed.category,
    venueName: parsed.venueName,
    city: parsed.city,
    state: parsed.state,
    imageUrl: storedImageUrl,
  };
}
