import "server-only";

import { createHash, createHmac, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const MAX_BYTES = 8 * 1024 * 1024;

export type UploadFolder = "comprovantes" | "ingressos" | "eventos" | "selfies";

const ALLOWED = new Map([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/webp", "webp"],
  ["application/pdf", "pdf"],
]);

const EXT_TO_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  pdf: "application/pdf",
};

const VALID_FILENAME = /^[0-9a-f-]{36}\.(png|jpg|webp|pdf)$/i;

function matchesMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === "image/png") {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === "image/jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }
  if (mimeType === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (mimeType === "application/pdf") {
    return (
      buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-"
    );
  }
  return false;
}

export type UploadResult =
  | { ok: true; url: string }
  | { ok: false; error: string };

type S3Config = {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
};

function getS3Config(): S3Config | null {
  const endpoint = process.env.S3_ENDPOINT?.trim().replace(/\/$/, "");
  const bucket = process.env.S3_BUCKET?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  return {
    endpoint,
    region: process.env.S3_REGION?.trim() || "auto",
    bucket,
    accessKeyId,
    secretAccessKey,
  };
}

export const storageIsRemote = () => Boolean(getS3Config());

function hmac(key: Buffer | string, data: string) {
  return createHmac("sha256", key).update(data).digest();
}

function sha256Hex(data: Buffer | string) {
  return createHash("sha256").update(data).digest("hex");
}

async function s3Fetch(
  cfg: S3Config,
  method: "GET" | "PUT",
  objectKey: string,
  body?: Buffer,
  contentType?: string,
) {
  const url = new URL(`${cfg.endpoint}/${cfg.bucket}/${objectKey}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body ?? "");

  const headers: Record<string, string> = {
    host: url.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (contentType) headers["content-type"] = contentType;

  const signedHeaders = Object.keys(headers).sort().join(";");
  const canonicalHeaders = Object.keys(headers)
    .sort()
    .map((k) => `${k}:${headers[k]}\n`)
    .join("");

  const canonicalRequest = [
    method,
    url.pathname,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const scope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmac(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, cfg.region);
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");
  const signature = createHmac("sha256", kSigning)
    .update(stringToSign)
    .digest("hex");

  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return fetch(url.toString(), {
    method,
    headers: { ...headers, Authorization: authorization },
    body: body ? new Uint8Array(body) : undefined,
  });
}

function storageDir(folder: UploadFolder) {
  if (process.env.VERCEL) {
    return join("/tmp", "zayora-uploads", folder);
  }
  return join(process.cwd(), "storage", "uploads", folder);
}

/**
 * Salva um Buffer validado em Cloudflare R2 / S3 (quando configurado no `.env`)
 * ou em disco local (`storage/uploads/`) e devolve a rota interna `/api/arquivos/...`.
 */
export async function saveUploadBuffer(
  buffer: Buffer,
  mimeType: string,
  folder: UploadFolder,
): Promise<UploadResult> {
  if (!buffer || buffer.length === 0) {
    return { ok: false, error: "Arquivo vazio." };
  }
  if (buffer.length > MAX_BYTES) {
    return { ok: false, error: "O arquivo precisa ter no máximo 8 MB." };
  }

  const extension = ALLOWED.get(mimeType);
  if (!extension) {
    return { ok: false, error: "Envie uma imagem (PNG, JPG, WebP) ou um PDF." };
  }
  if (!matchesMagicBytes(buffer, mimeType)) {
    return {
      ok: false,
      error: "O conteúdo do arquivo não corresponde a uma imagem ou PDF válido.",
    };
  }

  const name = `${randomUUID()}.${extension}`;
  const s3 = getS3Config();

  if (s3) {
    const res = await s3Fetch(s3, "PUT", `${folder}/${name}`, buffer, mimeType);
    if (!res.ok) {
      return {
        ok: false,
        error: "Não foi possível enviar o arquivo para o armazenamento seguro.",
      };
    }
    return { ok: true, url: `/api/arquivos/${folder}/${name}` };
  }

  const directory = storageDir(folder);
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, name), buffer);

  return { ok: true, url: `/api/arquivos/${folder}/${name}` };
}

/**
 * Salva o arquivo em Cloudflare R2 / S3 (quando configurado no `.env`) ou em
 * disco local (`storage/uploads/`) e devolve uma rota autenticada interna.
 */
export async function saveUpload(
  file: File,
  folder: UploadFolder,
): Promise<UploadResult> {
  if (!file || file.size === 0) return { ok: false, error: "Arquivo vazio." };
  if (file.size > MAX_BYTES) {
    return { ok: false, error: "O arquivo precisa ter no máximo 8 MB." };
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  return saveUploadBuffer(buffer, file.type, folder);
}

/** Lê um arquivo privado validando pasta e nome para evitar path traversal. */
export async function readPrivateUpload(
  folder: string,
  filename: string,
): Promise<{ data: Buffer; contentType: string } | null> {
  if (
    folder !== "comprovantes" &&
    folder !== "ingressos" &&
    folder !== "eventos" &&
    folder !== "selfies"
  ) {
    return null;
  }
  if (!VALID_FILENAME.test(filename)) return null;

  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  const contentType = EXT_TO_MIME[ext];
  if (!contentType) return null;

  const s3 = getS3Config();
  if (s3) {
    try {
      const res = await s3Fetch(s3, "GET", `${folder}/${filename}`);
      if (!res.ok) return null;
      const data = Buffer.from(await res.arrayBuffer());
      return { data, contentType };
    } catch {
      return null;
    }
  }

  try {
    const data = await readFile(join(storageDir(folder), filename));
    return { data, contentType };
  } catch {
    return null;
  }
}

export function isImage(file: File) {
  return ["image/png", "image/jpeg", "image/webp"].includes(file.type);
}
