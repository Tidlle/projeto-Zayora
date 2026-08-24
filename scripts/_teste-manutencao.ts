/**
 * Verificação temporária das regras de manutenção.
 * Cria um pedido para cada regra, roda a rotina e confere o resultado.
 */
import { prisma } from "../src/lib/prisma";
import { runOrderMaintenance } from "../src/lib/order-maintenance";
import { calcOrderAmounts } from "../src/lib/domain";

const days = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
const TAG = "teste-manutencao";

async function main() {
  const seller = await prisma.user.findUniqueOrThrow({
    where: { email: "ana@exemplo.com" },
  });
  const buyer = await prisma.user.findUniqueOrThrow({
    where: { email: "demo@zayora.com" },
  });

  const event = await prisma.event.create({
    data: {
      slug: TAG,
      title: "Evento de teste (já aconteceu)",
      date: days(3),
      city: "São Paulo",
      state: "SP",
      category: "SHOW",
      status: "PUBLISHED",
    },
  });

  const listing = await prisma.listing.create({
    data: {
      eventId: event.id,
      sellerId: seller.id,
      quantity: 0,
      priceCents: 10000,
      ticketType: "INTEIRA",
      status: "SOLD",
    },
  });

  const amounts = calcOrderAmounts(10000, 1);
  const base = {
    listingId: listing.id,
    eventId: event.id,
    buyerId: buyer.id,
    sellerId: seller.id,
    quantity: 1,
    unitPriceCents: 10000,
    ...amounts,
  };

  await prisma.order.create({
    data: { ...base, code: "ZY-TST001", status: "AGUARDANDO_PAGAMENTO", createdAt: days(2) },
  });
  await prisma.order.create({
    data: { ...base, code: "ZY-TST002", status: "EM_CUSTODIA", paidAt: days(5), createdAt: days(5) },
  });
  await prisma.order.create({
    data: {
      ...base,
      code: "ZY-TST003",
      status: "ENTREGUE",
      paidAt: days(6),
      deliveredAt: days(5),
      deliveryNote: "Transferido pelo app da bilheteria.",
      createdAt: days(6),
    },
  });

  const saldoAntes = seller.balanceCents;
  const report = await runOrderMaintenance();

  const finais = await prisma.order.findMany({
    where: { code: { startsWith: "ZY-TST" } },
    select: { code: true, status: true },
    orderBy: { code: "asc" },
  });
  const sellerDepois = await prisma.user.findUniqueOrThrow({
    where: { id: seller.id },
  });
  const listingDepois = await prisma.listing.findUniqueOrThrow({
    where: { id: listing.id },
  });

  console.log("\nResultado por pedido:");
  for (const order of finais) console.log(`  ${order.code} -> ${order.status}`);
  console.log(`\nAnúncio após reembolso: quantity=${listingDepois.quantity} status=${listingDepois.status}`);
  console.log(`Saldo do vendedor: ${saldoAntes} -> ${sellerDepois.balanceCents} (esperado +${amounts.sellerPayoutCents})`);
  console.log("\nRelatório:", JSON.stringify(report, null, 2));

  const esperado = [
    ["ZY-TST001", "CANCELADO"],
    ["ZY-TST002", "REEMBOLSADO"],
    ["ZY-TST003", "CONCLUIDO"],
  ];
  const ok =
    esperado.every(([code, status]) =>
      finais.some((o) => o.code === code && o.status === status),
    ) && sellerDepois.balanceCents === saldoAntes + amounts.sellerPayoutCents;

  // Limpeza
  await prisma.orderEvent.deleteMany({ where: { order: { is: { code: { startsWith: "ZY-TST" } } } } });
  await prisma.commission.deleteMany({ where: { order: { is: { code: { startsWith: "ZY-TST" } } } } });
  await prisma.order.deleteMany({ where: { code: { startsWith: "ZY-TST" } } });
  await prisma.listing.deleteMany({ where: { eventId: event.id } });
  await prisma.event.delete({ where: { id: event.id } });
  await prisma.notification.deleteMany({
    where: { OR: [{ body: { contains: "teste" } }, { body: { contains: "ZY-TST" } }] },
  });
  await prisma.user.update({
    where: { id: seller.id },
    data: { balanceCents: saldoAntes },
  });

  console.log(ok ? "\nPASSOU: as tres regras dispararam." : "\nFALHOU");
  if (!ok) process.exit(1);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
