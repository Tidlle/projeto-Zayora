/**
 * Roda a manutenção de pedidos localmente, sem passar pelo HTTP.
 * Rodar: npm run pedidos:manutencao
 */
import { runOrderMaintenance } from "../src/lib/order-maintenance";

async function main() {
  const report = await runOrderMaintenance();

  console.log(`Manutenção executada em ${report.ranAt}`);
  console.log(
    `  pedidos expirados por falta de pagamento: ${report.expiredUnpaid.length}`,
  );
  console.log(
    `  reembolsos por entrega não registrada:    ${report.refundedUndelivered.length}`,
  );
  console.log(
    `  pagamentos liberados ao vendedor:         ${report.releasedToSeller.length}`,
  );

  const touched = [
    ...report.expiredUnpaid,
    ...report.refundedUndelivered,
    ...report.releasedToSeller,
  ];
  if (touched.length) console.log(`\nPedidos afetados: ${touched.join(", ")}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
