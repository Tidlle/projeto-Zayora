import "server-only";

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const MAX_BYTES = 8 * 1024 * 1024;

const ALLOWED = new Map([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/webp", "webp"],
  ["application/pdf", "pdf"],
]);

export type UploadResult =
  | { ok: true; url: string }
  | { ok: false; error: string };

/**
 * Salva o arquivo em public/uploads e devolve a URL pública.
 * Em produção isto viraria um bucket (S3/R2) — aqui o disco resolve.
 */
export async function saveUpload(
  file: File,
  folder: "comprovantes" | "ingressos",
): Promise<UploadResult> {
  if (!file || file.size === 0) return { ok: false, error: "Arquivo vazio." };
  if (file.size > MAX_BYTES) {
    return { ok: false, error: "O arquivo precisa ter no máximo 8 MB." };
  }

  const extension = ALLOWED.get(file.type);
  if (!extension) {
    return { ok: false, error: "Envie uma imagem (PNG, JPG, WebP) ou um PDF." };
  }

  const name = `${randomUUID()}.${extension}`;
  const directory = join(process.cwd(), "public", "uploads", folder);
  await mkdir(directory, { recursive: true });
  await writeFile(
    join(directory, name),
    Buffer.from(await file.arrayBuffer()),
  );

  return { ok: true, url: `/uploads/${folder}/${name}` };
}

export function isImage(file: File) {
  return ["image/png", "image/jpeg", "image/webp"].includes(file.type);
}
