/**
 * Alterna o provider do datasource em prisma/schema.prisma entre sqlite e postgresql.
 * Uso:
 *   node scripts/switch-db-provider.mjs postgresql
 *   node scripts/switch-db-provider.mjs sqlite
 */
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const target = process.argv[2];
if (target !== "sqlite" && target !== "postgresql") {
  console.error("Uso: node scripts/switch-db-provider.mjs <sqlite|postgresql>");
  process.exit(1);
}

const schemaPath = join(process.cwd(), "prisma", "schema.prisma");
const content = await readFile(schemaPath, "utf8");

const updated = content.replace(
  /(datasource\s+db\s*\{[\s\S]*?provider\s*=\s*")[^"]+(")/,
  `$1${target}$2`,
);

if (updated === content) {
  console.log(`prisma/schema.prisma já está usando provider "${target}".`);
} else {
  await writeFile(schemaPath, updated, "utf8");
  console.log(`prisma/schema.prisma atualizado para provider "${target}".`);
  if (target === "postgresql") {
    console.log(
      "Próximo passo no deploy com PostgreSQL: defina DATABASE_URL no .env e rode `npx prisma db push` (ou crie novas migrations) e `npx prisma generate`.",
    );
  }
}
