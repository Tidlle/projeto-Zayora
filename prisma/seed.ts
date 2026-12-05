/**
 * Popula o Zayora com dados de demonstração.
 * Rodar: npm run db:seed  (ou npx prisma db seed)
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../src/generated/prisma/client";

function createSeedPrisma() {
  const url = process.env.DATABASE_URL ?? "file:./dev.db";
  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
    const pool = new Pool({
      connectionString: url,
      ...(url.includes("supabase") ? { ssl: { rejectUnauthorized: false } } : {}),
    });
    return new PrismaClient({ adapter: new PrismaPg(pool) });
  }
  const adapter = new PrismaBetterSqlite3({ url });
  return new PrismaClient({ adapter });
}

const prisma = createSeedPrisma();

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
  await prisma.passwordResetToken.deleteMany();
  await prisma.withdrawal.deleteMany();
  await prisma.orderMessage.deleteMany();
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
      document: "52998224725",
      phone: "11988887777",
      verified: true,
      referralCode: "DEMO2026",
      pixKey: "52998224725",
      bio: "Apaixonada por música eletrônica e festivais em SP.",
      lastSeenAt: new Date(),
    },
  });

  const [ana, bruno, carla, diego] = await Promise.all([
    prisma.user.create({
      data: {
        name: "Ana Ribeiro",
        email: "ana@exemplo.com",
        passwordHash,
        document: "11144477735",
        phone: "11977776666",
        verified: true,
        referralCode: "ANARIB01",
        pixKey: "ana@exemplo.com",
        lastSeenAt: new Date(Date.now() - 4 * 60 * 1000),
      },
    }),
    prisma.user.create({
      data: {
        name: "Bruno Prado",
        email: "bruno@exemplo.com",
        passwordHash,
        document: "12345678909",
        phone: "19988885555",
        verified: true,
        referralCode: "BRUNOP02",
        pixKey: "12345678909",
        lastSeenAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      },
    }),
    prisma.user.create({
      data: {
        name: "Carla Menezes",
        email: "carla@exemplo.com",
        passwordHash,
        document: "98765432100",
        phone: "21999994444",
        verified: true,
        referralCode: "CARLAM03",
        pixKey: "98765432100",
        lastSeenAt: daysAgo(1),
      },
    }),
    prisma.user.create({
      data: {
        name: "Diego Fontes",
        email: "diego@exemplo.com",
        passwordHash,
        verified: false,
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
      extraDays: [7, 8],
      boxOffice: "Ticketmaster",
      description:
        "Três dias de festival, dois palcos e mais de 20 atrações nacionais e internacionais no Mineirão.",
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
        const extraDates =
          "extraDays" in seed && Array.isArray(seed.extraDays)
            ? JSON.stringify(
                seed.extraDays.map((d) =>
                  daysFromNow(d).toISOString().slice(0, 10),
                ),
              )
            : null;
        return [
          seed.slug,
          await prisma.event.create({
            data: {
              slug: seed.slug,
              title: seed.title,
              description: seed.description,
              date: daysFromNow(seed.days),
              extraDates,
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
  ) as Record<string, { id: string; date: Date; extraDates: string | null }>;

  console.log("Criando anúncios...");
  const cerradoPassaporteDates = JSON.stringify([
    daysFromNow(6).toISOString().slice(0, 10),
    daysFromNow(7).toISOString().slice(0, 10),
    daysFromNow(8).toISOString().slice(0, 10),
  ]);
  const listingSeeds = [
    { event: "cerrado-festival-2026", seller: ana, qty: 2, price: 12000, prevPrice: 14500, origPrice: 16000, type: "MEIA", sector: "Pista", offers: true, autoAcceptMinCents: 11000, absorbsBuyerFee: true, together: false, createdDaysAgo: 11 },
    { event: "cerrado-festival-2026", seller: bruno, qty: 1, price: 18500, origPrice: 22000, eventDates: cerradoPassaporteDates, type: "INTEIRA", sector: "Pista Premium", offers: false, competitorRule: "UNDERCUT_ON_PUBLISH", minPriceCents: 16500, together: false, createdDaysAgo: 6 },
    { event: "agents-of-time-ame", seller: bruno, qty: 4, price: 24500, prevPrice: 28000, origPrice: 29000, type: "INTEIRA", sector: "Pista", offers: true, absorbsBuyerFee: true, together: false, createdDaysAgo: 9 },
    { event: "agents-of-time-ame", seller: diego, qty: 2, price: 29000, type: "VIP", sector: "Lounge", offers: false, together: true, createdDaysAgo: 3 },
    { event: "sven-vath-sp", seller: ana, qty: 1, price: 21000, type: "INTEIRA", sector: "Pista", offers: true, autoAcceptMinCents: 19500, createdDaysAgo: 5 },
    { event: "meduza-live-rio", seller: carla, qty: 3, price: 14000, type: "MEIA", sector: "Pista", offers: true, createdDaysAgo: 8 },
    { event: "churrasquinho-menos-e-mais", seller: diego, qty: 2, price: 27500, type: "INTEIRA", sector: "Área VIP", offers: false, createdDaysAgo: 2 },
    { event: "solomun-curitiba", seller: bruno, qty: 6, price: 38400, type: "INTEIRA", sector: "Pista", offers: true, createdDaysAgo: 12 },
    { event: "turne-nacional-allianz", seller: ana, qty: 2, price: 45000, type: "INTEIRA", sector: "Cadeira Superior", offers: false, createdDaysAgo: 4 },
    { event: "turne-nacional-allianz", seller: demo, qty: 1, price: 39000, origPrice: 44000, type: "MEIA", sector: "Pista", offers: true, absorbsBuyerFee: true, autoAcceptMinCents: 36000, competitorRule: "UNDERCUT_ON_PUBLISH", minPriceCents: 35000, createdDaysAgo: 1 },
    { event: "keinemusik-sp-2026", seller: diego, qty: 5, price: 41500, type: "INTEIRA", sector: "Pista", offers: true, createdDaysAgo: 7 },
    { event: "classico-decisivo-mineirao", seller: carla, qty: 2, price: 16000, type: "MEIA", sector: "Arquibancada", deliveryMethod: "EM_MAOS", physicalState: "MG", physicalCity: "Belo Horizonte", offers: true, createdDaysAgo: 10 },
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
          previousPriceCents:
            "prevPrice" in seed && typeof seed.prevPrice === "number"
              ? seed.prevPrice
              : null,
          originalPriceCents:
            "origPrice" in seed && typeof seed.origPrice === "number"
              ? seed.origPrice
              : null,
          eventDates:
            "eventDates" in seed && typeof seed.eventDates === "string"
              ? seed.eventDates
              : null,
          ticketType: seed.type,
          sector: seed.sector,
          acceptsOffers: seed.offers,
          autoAcceptMinCents:
            "autoAcceptMinCents" in seed &&
            typeof seed.autoAcceptMinCents === "number"
              ? seed.autoAcceptMinCents
              : null,
          absorbsBuyerFee:
            "absorbsBuyerFee" in seed && typeof seed.absorbsBuyerFee === "boolean"
              ? seed.absorbsBuyerFee
              : false,
          competitorRule:
            "competitorRule" in seed && typeof seed.competitorRule === "string"
              ? seed.competitorRule
              : "OFF",
          minPriceCents:
            "minPriceCents" in seed && typeof seed.minPriceCents === "number"
              ? seed.minPriceCents
              : null,
          sellTogether:
            "together" in seed && typeof seed.together === "boolean"
              ? seed.together
              : false,
          deliveryMethod:
            "deliveryMethod" in seed && typeof seed.deliveryMethod === "string"
              ? seed.deliveryMethod
              : "TRANSFERENCIA",
          physicalState:
            "physicalState" in seed && typeof seed.physicalState === "string"
              ? seed.physicalState
              : null,
          physicalCity:
            "physicalCity" in seed && typeof seed.physicalCity === "string"
              ? seed.physicalCity
              : null,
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

  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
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
      paymentFeeCents: 0,
      totalCents: escrowListing.priceCents,
      sellerPayoutCents:
        escrowListing.priceCents -
        Math.round(escrowListing.priceCents * 0.03) -
        199,
      status: "EM_CUSTODIA",
      paymentMethod: "PIX",
      paymentProvider: "SIMULADO",
      paidAt: twoHoursAgo,
      createdAt: twoHoursAgo,
    },
  });

  await prisma.orderEvent.createMany({
    data: [
      { orderId: completed.id, type: "CRIADO", message: "Pedido aberto.", createdAt: daysAgo(6) },
      { orderId: completed.id, type: "PAGO", message: "Pagamento confirmado via PIX. Valor retido em custódia.", createdAt: daysAgo(6) },
      { orderId: completed.id, type: "ENTREGUE", message: "Vendedora registrou a transferência do ingresso.", createdAt: daysAgo(6) },
      { orderId: completed.id, type: "CONCLUIDO", message: "Comprador confirmou o recebimento. Pagamento liberado.", createdAt: daysAgo(5) },
      { orderId: inEscrow.id, type: "CRIADO", message: "Pedido aberto.", createdAt: twoHoursAgo },
      { orderId: inEscrow.id, type: "PAGO", message: "Pagamento confirmado via PIX. Valor retido em custódia.", createdAt: twoHoursAgo },
    ],
  });

  await prisma.orderMessage.createMany({
    data: [
      {
        orderId: inEscrow.id,
        senderId: demo.id,
        body: "Oi Bruno! Acabei de pagar via Pix. Meu e-mail da Ingresse é demo@zayora.com.",
        createdAt: twoHoursAgo,
      },
      {
        orderId: inEscrow.id,
        senderId: bruno.id,
        body: "Perfeito, Marina! Vou iniciar a transferência nominal na Ingresse agora mesmo e já marco a entrega aqui.",
        createdAt: new Date(twoHoursAgo.getTime() + 10 * 60 * 1000),
      },
    ],
  });

  await prisma.user.update({
    where: { id: carla.id },
    data: { balanceCents: completed.sellerPayoutCents - 5000 },
  });

  await prisma.withdrawal.create({
    data: {
      userId: carla.id,
      amountCents: 5000,
      pixKey: "98765432100",
      status: "PROCESSADO",
      externalTransferId: "sim_tx_seed_01",
      createdAt: daysAgo(4),
      processedAt: daysAgo(4),
    },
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
