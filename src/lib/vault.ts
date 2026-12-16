import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
} from "node:crypto";
import { logger } from "@/lib/logger";

const ALGORITHM = "aes-256-gcm";
const PREFIX = "v1";

let cachedKey: Buffer | null = null;

function vaultKey(): Buffer {
  if (cachedKey) return cachedKey;
  const rawSecret =
    process.env.VAULT_SECRET?.trim() || process.env.AUTH_SECRET?.trim();
  if (!rawSecret || rawSecret.length < 16) {
    throw new Error(
      "AUTH_SECRET (ou VAULT_SECRET) ausente ou muito curto para proteger o Cofre Zayora.",
    );
  }
  cachedKey = scryptSync(rawSecret, "zayora-ticket-vault-v1", 32);
  return cachedKey;
}

/** Criptografa um link individual do cofre com AES-256-GCM autenticado. */
export function encryptVaultLink(plainUrl: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, vaultKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(plainUrl, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

/** Descriptografa um link individual do cofre validando a tag de integridade GCM. */
export function decryptVaultLink(payload: string): string | null {
  try {
    const parts = payload.split(":");
    if (parts.length !== 4 || parts[0] !== PREFIX) return null;
    const [, ivHex, tagHex, dataHex] = parts;
    const iv = Buffer.from(ivHex, "hex");
    const tag = Buffer.from(tagHex, "hex");
    const encrypted = Buffer.from(dataHex, "hex");
    if (iv.length !== 12 || tag.length !== 16) return null;

    const decipher = createDecipheriv(ALGORITHM, vaultKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch (error) {
    logger.warn("vault.decrypt.failed", {
      component: "vault",
      operation: "decryptVaultLink",
      outcome: "invalid_ciphertext",
      errorCode: error instanceof Error ? error.name : "UNKNOWN",
    });
    return null;
  }
}

/** Criptografa uma lista de links para armazenamento seguro no banco. */
export function encryptVaultLinks(urls: string[]): string {
  return JSON.stringify(urls.map((url) => encryptVaultLink(url)));
}

/** Descriptografa a lista JSON de links armazenados em um anúncio ou pedido. */
export function decryptVaultLinks(
  encryptedJson: string | null | undefined,
): string[] {
  if (!encryptedJson) return [];
  try {
    const parsed = JSON.parse(encryptedJson);
    if (!Array.isArray(parsed)) return [];
    const urls: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      const plain = decryptVaultLink(item);
      if (plain) urls.push(plain);
    }
    return urls;
  } catch {
    logger.warn("vault.decrypt_list.failed", {
      component: "vault",
      operation: "decryptVaultLinks",
      outcome: "malformed_json",
    });
    return [];
  }
}

function matchesOfficialDomain(hostname: string, allowedDomains: string[]) {
  const host = hostname.toLowerCase();
  return allowedDomains.some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  );
}

/**
 * Valida os links de transferência pré-depositados pelo vendedor no Cofre:
 * - Exige HTTPS e domínio oficial exato da bilheteria do evento;
 * - Rejeita URLs genéricas da página inicial sem código/caminho de resgate;
 * - Exige links distintos entre si;
 * - Em venda avulsa (`!sellTogether`), exige exatamente 1 link por ingresso.
 */
export function validateVaultTransferLinks(params: {
  rawLinks: string[];
  quantity: number;
  sellTogether: boolean;
  allowedDomains: string[];
  boxOfficeName: string;
}): { ok: true; links: string[] } | { ok: false; error: string } {
  const cleaned = params.rawLinks.map((item) => item.trim()).filter(Boolean);

  if (!params.sellTogether && cleaned.length !== params.quantity) {
    return {
      ok: false,
      error:
        params.quantity === 1
          ? `Cole o link oficial de transferência gerado na ${params.boxOfficeName}.`
          : `Para venda avulsa de ${params.quantity} ingressos com Cofre Automático, informe 1 link oficial de transferência para cada ingresso (${params.quantity} links no total).`,
    };
  }

  if (params.sellTogether && (cleaned.length < 1 || cleaned.length > params.quantity)) {
    return {
      ok: false,
      error: `Informe entre 1 e ${params.quantity} link(s) oficial(is) de transferência da ${params.boxOfficeName} para o pacote.`,
    };
  }

  const normalized: string[] = [];
  for (let index = 0; index < cleaned.length; index++) {
    let parsed: URL;
    try {
      parsed = new URL(cleaned[index]);
    } catch {
      return {
        ok: false,
        error: `O link do ingresso ${index + 1} não é um endereço válido. Copie o link completo começando com https://.`,
      };
    }

    if (parsed.protocol !== "https:") {
      return {
        ok: false,
        error: `O link do ingresso ${index + 1} precisa começar com https://.`,
      };
    }

    if (!matchesOfficialDomain(parsed.hostname, params.allowedDomains)) {
      return {
        ok: false,
        error: `O link do ingresso ${index + 1} precisa pertencer ao domínio oficial da ${params.boxOfficeName} (${params.allowedDomains[0]}).`,
      };
    }

    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    const segments = cleanPath.split("/").filter(Boolean);
    const isGenericHomeSegment =
      segments.length === 1 &&
      ["pt-br", "pt", "en", "es", "home", "index.html", "eventos", "events"].includes(
        segments[0].toLowerCase(),
      );
    if ((segments.length === 0 || isGenericHomeSegment) && parsed.search.length <= 1) {
      return {
        ok: false,
        error: `O link do ingresso ${index + 1} aponta apenas para a página inicial da ${params.boxOfficeName}. Cole o link específico de transferência/resgate do ingresso.`,
      };
    }

    normalized.push(parsed.toString());
  }

  if (new Set(normalized).size !== normalized.length) {
    return {
      ok: false,
      error:
        "Existem links de transferência repetidos. Cada ingresso precisa ter seu próprio link exclusivo.",
    };
  }

  return { ok: true, links: normalized };
}
