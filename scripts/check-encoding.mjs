/**
 * Detecta arquivos com acentuação corrompida (UTF-8 lido como Latin-1).
 * Rodar: node scripts/check-encoding.mjs
 */
import { readdir, readFile } from "node:fs/promises";
import { join, extname } from "node:path";

const ROOTS = ["src", "prisma", "scripts"];
const EXTENSIONS = new Set([".ts", ".tsx", ".mjs", ".js", ".css", ".md"]);
// O próprio verificador contém o padrão que procura.
const SKIP = new Set([
  "node_modules",
  "generated",
  ".next",
  "check-encoding.mjs",
]);

// Sequências típicas de mojibake: "Ã" ou "Â" seguido de outro byte alto.
const MOJIBAKE = /[ÃÂ][-¿]/;

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else if (EXTENSIONS.has(extname(entry.name))) yield path;
  }
}

const bad = [];
for (const root of [...ROOTS, "."]) {
  const target = root === "." ? null : root;
  if (!target) continue;
  for await (const path of walk(target)) {
    const text = await readFile(path, "utf8");
    if (MOJIBAKE.test(text) || text.includes("�")) bad.push(path);
  }
}

for (const file of ["README.md"]) {
  const text = await readFile(file, "utf8");
  if (MOJIBAKE.test(text) || text.includes("�")) bad.push(file);
}

if (bad.length) {
  console.error(`${bad.length} arquivo(s) com acentuação corrompida:`);
  for (const path of bad) console.error(`  ${path}`);
  process.exit(1);
}
console.log("Acentuação OK em todos os arquivos.");
