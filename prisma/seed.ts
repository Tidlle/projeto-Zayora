/**
 * Popula o Zayora com dados de demonstração.
 * Rodar: npm run db:seed  (ou npx prisma db seed)
 */
import bcrypt from "bcryptjs";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./dev.db",
});
const prisma = new PrismaClient({ adapter });

const DEMO_PASSWORD = "zayora123";

const daysFromNow = (days: number, hour = 22) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date;
};

const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(9 + (days % 8), 0, 0, 0);
  return date;
};

const cover = (n: number) => `/capas/${String(n).padStart(2, "0")}.svg`;

async function main() {
  console.log("Limpando dados anteriores...");
  await prisma.commission.deleteMany();
  await prisma.orderEvent.deleteMany();
  await prisma.dispute.deleteMany();
  await prisma.order.deleteMany();
  await prisma.offer.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.interest.deleteMany();
  await prisma.priceAlert.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.event.deleteMany();
  await prisma.venue.deleteMany();
  await prisma.partner.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  console.log("Criando usuários...");
  const admin = await prisma.user.create({
    data: {
      name: "Equipe Zayora",
      email: "admin@zayora.com",
      passwordHash,
      role: "ADMIN",
      verified: true,
      referralCode: "ZAYORA01",
    },
  });

  const demo = await prisma.user.create({
    data: {
      name: "Marina Costa",
      email: "demo@zayora.com",
      passwordHash,
      verified: true,
      referralCode: "DEMO2026",
      pixKey: "demo@zayora.com",
    },
  });

  const [ana, bruno, carla, diego] = await Promise.all([
    prisma.user.create({
      data: {
        name: "Ana Ribeiro",
        email: "ana@exemplo.com",
        passwordHash,
        verified: true,
        referralCode: "ANARIB01",
      },
    }),
    prisma.user.create({
      data: {
        name: "Bruno Prado",
        email: "bruno@exemplo.com",
        passwordHash,
        verified: true,
        referralCode: "BRUNOP02",
      },
    }),
    prisma.user.create({
      data: {
        name: "Carla Menezes",
        email: "carla@exemplo.com",
        passwordHash,
        referralCode: "CARLAM03",
      },
    }),
    prisma.user.create({
      data: {
        name: "Diego Fontes",
        email: "diego@exemplo.com",
        passwordHash,
        referralCode: "DIEGOF04",
      },
    }),
  ]);

  // Carla veio pelo link do usuário demo — alimenta o "Indique e ganhe".
  await prisma.user.update({
    where: { id: carla.id },
    data: { referredById: demo.id },
  });

  console.log("Criando locais...");
  const venueData = [
    { name: "Estádio Mineirão", slug: "estadio-mineirao", city: "Belo Horizonte", state: "MG" },
    { name: "Allianz Parque", slug: "allianz-parque", city: "São Paulo", state: "SP" },
    { name: "Laroc Club", slug: "laroc-club", city: "Valinhos", state: "SP" },
    { name: "Ame Club", slug: "ame-club", city: "Valinhos", state: "SP" },
    { name: "Pedreira Paulo Leminski", slug: "pedreira-paulo-leminski", city: "Curitiba", state: "PR" },
    { name: "Espaço Unimed", slug: "espaco-unimed", city: "São Paulo", state: "SP" },
    { name: "Jeunesse Arena", slug: "jeunesse-arena", city: "Rio de Janeiro", state: "RJ" },
    { name: "Sambódromo de Paulínia", slug: "sambodromo-de-paulinia", city: "Paulínia", state: "SP" },
    { name: "Teatro Riachuelo", slug: "teatro-riachuelo", city: "Rio de Janeiro", state: "RJ" },
  ];
  const venues = Object.fromEntries(
    await Promise.all(
      venueData.map(async (venue) => [
        venue.slug,
        await prisma.venue.create({ data: venue }),
      ]),
    ),
  ) as Record<string, { id: string; city: string; state: string }>;

  console.log("Criando eventos...");
  const eventSeeds = [
    {
      slug: "cerrado-festival-2026",
      title: "Cerrado Festival 2026",
      category: "FESTIVAL",
      venue: "estadio-mineirao",
      days: 6,
      boxOffice: "Ticketmaster",
      description:
        "Dois palcos, mais de 20 atrações nacionais e internacionais em uma noite única no Mineirão.",
    },
    {
      slug: "alok-rave-the-world",
      title: "Alok apresenta Rave the World",
      category: "FESTA",
      venue: "laroc-club",
      days: 7,
      boxOffice: "Ingresse",
      description: "Alok comanda a pista do Laroc em uma edição especial da turnê Rave the World.",
    },
    {
      slug: "agents-of-time-ame",
      title: "Agents of Time",
      category: "FESTA",
      venue: "ame-club",
      days: 9,
      boxOffice: "Ingresse",
      description: "O trio italiano traz seu live set melódico para o Ame Club.",
    },
    {
      slug: "sven-vath-sp",
      title: "Sven Väth — All Night Long",
      category: "FESTA",
      venue: "espaco-unimed",
      days: 12,
      boxOffice: "Shotgun",
      description: "Papa Sven em uma sessão de seis horas ininterruptas.",
    },
    {
      slug: "meduza-live-rio",
      title: "Meduza Live",
      category: "FESTA",
      venue: "jeunesse-arena",
      days: 18,
      boxOffice: "Eventim",
      description: "O duo italiano apresenta o novo álbum ao vivo na Jeunesse Arena.",
    },
    {
      slug: "churrasquinho-menos-e-mais",
      title: "Churrasquinho Menos É Mais",
      category: "SHOW",
      venue: "sambodromo-de-paulinia",
      days: 24,
      boxOffice: "Sympla",
      description: "Pagode do começo ao fim, com churrasco e open bar opcional.",
    },
    {
      slug: "solomun-curitiba",
      title: "Solomun :: Curitiba",
      category: "FESTA",
      venue: "pedreira-paulo-leminski",
      days: 33,
      boxOffice: "Ingresse",
      description: "Solomun na Pedreira, com estrutura de som 360º.",
    },
    {
      slug: "turne-nacional-allianz",
      title: "Turnê Nacional — Allianz Parque",
      category: "SHOW",
      venue: "allianz-parque",
      days: 41,
      boxOffice: "Ticketmaster",
      description: "A maior turnê do ano chega a São Paulo com produção completa.",
    },
    {
      slug: "keinemusik-sp-2026",
      title: "Keinemusik São Paulo",
      category: "FESTA",
      venue: "espaco-unimed",
      days: 52,
      boxOffice: "Shotgun",
      description: "&ME, Rampa e Adam Port juntos em São Paulo.",
    },
    {
      slug: "classico-decisivo-mineirao",
      title: "Clássico Decisivo — Final",
      category: "ESPORTE",
      venue: "estadio-mineirao",
      days: 63,
      boxOffice: "Futebol Card",
      description: "Jogo de volta da final, com casa cheia garantida.",
    },
    {
      slug: "musical-broadway-rio",
      title: "Musical da Broadway — Temporada Rio",
      category: "TEATRO",
      venue: "teatro-riachuelo",
      days: 74,
      boxOffice: "Ticket360",
      description: "Montagem brasileira do musical premiado, em temporada limitada.",
    },
    {
      slug: "reveillon-praia-2027",
      title: "Réveillon na Praia 2027",
      category: "FESTIVAL",
      venue: "jeunesse-arena",
      days: 96,
      boxOffice: "Sympla",
      description: "Virada do ano com line-up de 12 horas e queima de fogos.",
    },
  ];

  const events = Object.fromEntries(
    await Promise.all(
      eventSeeds.map(async (seed, index) => {
        const venue = venues[seed.venue];
        return [
          seed.slug,
          await prisma.event.create({
            data: {
              slug: seed.slug,
              title: seed.title,
              description: seed.description,
              date: daysFromNow(seed.days),
              category: seed.category,
              imageUrl: cover((index % 8) + 1),
              city: venue.city,
              state: venue.state,
              venueId: venue.id,
              boxOffice: seed.boxOffice,
              createdById: admin.id,
            },
          }),
        ];
      }),
    ),
  ) as Record<string, { id: string }>;

  console.log("Criando anúncios...");
  const listingSeeds = [
    { event: "cerrado-festival-2026", seller: ana, qty: 2, price: 12000, type: "MEIA", sector: "Pista", offers: true, createdDaysAgo: 11 },
    { event: "cerrado-festival-2026", seller: bruno, qty: 1, price: 18500, type: "INTEIRA", sector: "Pista Premium", offers: false, createdDaysAgo: 6 },
    { event: "agents-of-time-ame", seller: bruno, qty: 4, price: 24500, type: "INTEIRA", sector: "Pista", offers: true, createdDaysAgo: 9 },
    { event: "agents-of-time-ame", seller: diego, qty: 2, price: 29000, type: "VIP", sector: "Lounge", offers: false, createdDaysAgo: 3 },
    { event: "sven-vath-sp", seller: ana, qty: 1, price: 21000, type: "INTEIRA", sector: "Pista", offers: true, createdDaysAgo: 5 },
    { event: "meduza-live-rio", seller: carla, qty: 3, price: 14000, type: "MEIA", sector: "Pista", offers: true, createdDaysAgo: 8 },
    { event: "churrasquinho-menos-e-mais", seller: diego, qty: 2, price: 27500, type: "INTEIRA", sector: "Área VIP", offers: false, createdDaysAgo: 2 },
    { event: "solomun-curitiba", seller: bruno, qty: 6, price: 38400, type: "INTEIRA", sector: "Pista", offers: true, createdDaysAgo: 12 },
    { event: "turne-nacional-allianz", seller: ana, qty: 2, price: 45000, type: "INTEIRA", sector: "Cadeira Superior", offers: false, createdDaysAgo: 4 },
    { event: "turne-nacional-allianz", seller: demo, qty: 1, price: 39000, type: "MEIA", sector: "Pista", offers: true, createdDaysAgo: 1 },
    { event: "keinemusik-sp-2026", seller: diego, qty: 5, price: 41500, type: "INTEIRA", sector: "Pista", offers: true, createdDaysAgo: 7 },
    { event: "classico-decisivo-mineirao", seller: carla, qty: 2, price: 16000, type: "MEIA", sector: "Arquibancada", offers: true, createdDaysAgo: 10 },
    { event: "musical-broadway-rio", seller: ana, qty: 2, price: 22000, type: "INTEIRA", sector: "Plateia", offers: false, createdDaysAgo: 5 },
    { event: "reveillon-praia-2027", seller: bruno, qty: 4, price: 68000, type: "CAMAROTE", sector: "Camarote Open Bar", offers: true, createdDaysAgo: 13 },
  ];

  const createdListings = await Promise.all(
    listingSeeds.map((seed) =>
      prisma.listing.create({
        data: {
          eventId: events[seed.event].id,
          sellerId: seed.seller.id,
          quantity: seed.qty,
          priceCents: seed.price,
          ticketType: seed.type,
          sector: seed.sector,
          acceptsOffers: seed.offers,
          deliveryMethod: "TRANSFERENCIA",
          status: "APPROVED",
          notes: "Transferência feita na plataforma oficial logo após a confirmação.",
          createdAt: daysAgo(seed.createdDaysAgo),
        },
      }),
    ),
  );

  // Um anúncio pendente para a fila de moderação do admin.
  await prisma.listing.create({
    data: {
      eventId: events["meduza-live-rio"].id,
      sellerId: diego.id,
      quantity: 2,
      priceCents: 9900,
      ticketType: "INTEIRA",
      sector: "Pista",
      acceptsOffers: false,
      deliveryMethod: "PDF",
      status: "PENDING",
      notes: "Comprei dois e não vou mais. Envio o PDF na hora.",
      aiRiskScore: 65,
      aiRiskReason:
        "Preço muito abaixo do mercado do evento · Anúncio sem comprovante de compra anexado · Vendedor ainda não concluiu nenhuma venda",
      aiFairPriceCents: 14000,
    },
  });

  console.log("Criando sinais de demanda...");
  const interestRows: { eventId: string; userId: string | null; createdAt: Date }[] = [];
  const buyers = [demo, carla, diego, ana, bruno];
  for (const [slug, event] of Object.entries(events)) {
    // Eventos mais próximos concentram mais interesse.
    const heat = eventSeeds.find((seed) => seed.slug === slug)!.days < 30 ? 3 : 1;
    for (let day = 0; day < 14; day++) {
      const count = Math.floor(Math.random() * (heat + 1));
      for (let i = 0; i < count; i++) {
        interestRows.push({
          eventId: event.id,
          userId: buyers[(day + i) % buyers.length].id,
          createdAt: daysAgo(13 - day),
        });
      }
    }
  }
  await prisma.interest.createMany({ data: interestRows });

  console.log("Criando comentários e alertas...");
  await prisma.comment.createMany({
    data: [
      {
        eventId: events["cerrado-festival-2026"].id,
        userId: carla.id,
        body: "Alguém sabe se o portão abre às 18h ou 20h?",
        createdAt: daysAgo(4),
      },
      {
        eventId: events["cerrado-festival-2026"].id,
        userId: bruno.id,
        body: "Pelo site oficial, abre 18h. Chegando cedo dá pra pegar a grade.",
        createdAt: daysAgo(3),
      },
      {
        eventId: events["agents-of-time-ame"].id,
        userId: demo.id,
        body: "Procuro 2 ingressos de pista, pago até R$ 250 cada.",
        createdAt: daysAgo(2),
      },
    ],
  });

  await prisma.priceAlert.create({
    data: {
      eventId: events["solomun-curitiba"].id,
      userId: demo.id,
      maxPriceCents: 35000,
      quantity: 2,
    },
  });

  console.log("Criando pedidos de exemplo...");
  const soldListing = createdListings[5]; // Meduza, da Carla
  const completed = await prisma.order.create({
    data: {
      code: "ZY-4KDQ7A",
      listingId: soldListing.id,
      eventId: events["meduza-live-rio"].id,
      buyerId: demo.id,
      sellerId: carla.id,
      quantity: 1,
      unitPriceCents: soldListing.priceCents,
      subtotalCents: soldListing.priceCents,
      feeCents: Math.round(soldListing.priceCents * 0.03),
      totalCents: soldListing.priceCents,
      sellerPayoutCents:
        soldListing.priceCents - Math.round(soldListing.priceCents * 0.03),
      status: "CONCLUIDO",
      paymentMethod: "PIX",
      deliveryNote: "Transferência confirmada pelo app da bilheteria.",
      paidAt: daysAgo(6),
      deliveredAt: daysAgo(6),
      confirmedAt: daysAgo(5),
      releasedAt: daysAgo(5),
      createdAt: daysAgo(6),
    },
  });

  const escrowListing = createdListings[2]; // Agents of Time, do Bruno
  const inEscrow = await prisma.order.create({
    data: {
      code: "ZY-8PMR3T",
      listingId: escrowListing.id,
      eventId: events["agents-of-time-ame"].id,
      buyerId: demo.id,
      sellerId: bruno.id,
      quantity: 1,
      unitPriceCents: escrowListing.priceCents,
      subtotalCents: escrowListing.priceCents,
      feeCents: Math.round(escrowListing.priceCents * 0.03),
      totalCents: escrowListing.priceCents,
      sellerPayoutCents:
        escrowListing.priceCents - Math.round(escrowListing.priceCents * 0.03),
      status: "EM_CUSTODIA",
      paymentMethod: "PIX",
      paidAt: daysAgo(1),
      createdAt: daysAgo(1),
    },
  });

  await prisma.orderEvent.createMany({
    data: [
      { orderId: completed.id, type: "CRIADO", message: "Pedido aberto.", createdAt: daysAgo(6) },
      { orderId: completed.id, type: "PAGO", message: "Pagamento confirmado via PIX. Valor retido em custódia.", createdAt: daysAgo(6) },
      { orderId: completed.id, type: "ENTREGUE", message: "Vendedora registrou a transferência do ingresso.", createdAt: daysAgo(6) },
      { orderId: completed.id, type: "CONCLUIDO", message: "Comprador confirmou o recebimento. Pagamento liberado.", createdAt: daysAgo(5) },
      { orderId: inEscrow.id, type: "CRIADO", message: "Pedido aberto.", createdAt: daysAgo(1) },
      { orderId: inEscrow.id, type: "PAGO", message: "Pagamento confirmado via PIX. Valor retido em custódia.", createdAt: daysAgo(1) },
    ],
  });

  await prisma.user.update({
    where: { id: carla.id },
    data: { balanceCents: completed.sellerPayoutCents },
  });

  await prisma.commission.create({
    data: {
      userId: demo.id,
      orderId: completed.id,
      amountCents: Math.round(completed.feeCents * 0.2),
      status: "PAGA",
    },
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: demo.id,
        type: "ORDER_PAID",
        title: "Aguardando o envio do ingresso",
        body: "O vendedor foi avisado e precisa enviar o ingresso do Agents of Time.",
        link: `/pedidos/${inEscrow.code}`,
        createdAt: daysAgo(1),
      },
      {
        userId: demo.id,
        type: "COMMISSION",
        title: "Você ganhou comissão",
        body: "Uma compra da sua indicada foi concluída.",
        link: "/conta/carteira",
        createdAt: daysAgo(5),
      },
      {
        userId: bruno.id,
        type: "ORDER_PAID",
        title: "Ingresso vendido — envie agora",
        body: "O comprador já pagou. Envie o ingresso para liberar seu pagamento.",
        link: `/pedidos/${inEscrow.code}`,
        createdAt: daysAgo(1),
      },
    ],
  });

  console.log("Criando parceiros...");
  await prisma.partner.createMany({
    data: [
      { name: "Impact Eventos", slug: "impact-eventos", featured: true, description: "Produtora de festivais no Sudeste." },
      { name: "RT Eventos", slug: "rt-eventos", featured: true, description: "Casas noturnas e festas eletrônicas." },
      { name: "Norte Live", slug: "norte-live", description: "Shows e turnês no Norte e Nordeste." },
      { name: "Cena Cultural", slug: "cena-cultural", description: "Teatro e espetáculos itinerantes." },
    ],
  });

  console.log("\nPronto! Contas de demonstração (senha: %s)", DEMO_PASSWORD);
  console.table([
    { conta: "demo@zayora.com", papel: "comprador/vendedor" },
    { conta: "admin@zayora.com", papel: "administrador" },
    { conta: "ana@exemplo.com", papel: "vendedora" },
    { conta: "bruno@exemplo.com", papel: "vendedor" },
  ]);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
