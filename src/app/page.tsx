import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CreditCard,
  Disc3,
  Drama,
  Flame,
  Headphones,
  Lock,
  MapPin,
  Mic2,
  Sparkles,
  TrendingDown,
  Trophy,
  Zap,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { BOX_OFFICE_GUIDES } from "@/lib/box-offices";
import {
  formatBRL,
  formatDateShort,
  publicName,
} from "@/lib/format";
import {
  formatTicketCategory,
  PLATFORM_FEE_RATE,
  type EventCategory,
} from "@/lib/domain";
import { getUpcomingEvents } from "@/lib/queries";
import { EventCard } from "@/components/events/event-card";
import { SearchBar } from "@/components/layout/search-bar";
import { ButtonLink } from "@/components/ui/button";
import {
  AiBadge,
  Avatar,
  Badge,
  Card,
  EmptyState,
  SectionTitle,
} from "@/components/ui/primitives";
import {
  AccordionFAQ,
  SpotlightCard,
  SpotlightLink,
} from "@/components/ui/interactive";

const trustPoints = [
  {
    icon: Lock,
    title: "Pagamento em custódia",
    text: "Seu dinheiro fica retido pela plataforma e só vai para o vendedor depois que você confirma o ingresso.",
  },
  {
    icon: CreditCard,
    title: "Pix e cartão",
    text: "Pague como preferir. Confirmação imediata e comprovante registrado no pedido.",
  },
  {
    icon: Headphones,
    title: "Mediação humana",
    text: "Qualquer divergência vira disputa analisada pela nossa equipe com base nas evidências do pedido.",
  },
];

const custodySteps = [
  {
    title: "Pagamento retido em custódia",
    text: "O comprador paga via Pix ou cartão e o dinheiro fica bloqueado na plataforma.",
  },
  {
    title: "Transferência guiada do ingresso",
    text: "O vendedor transfere na bilheteria oficial ou envia o arquivo dentro do pedido.",
  },
  {
    title: `Confirmação e repasse de ${100 - Math.round(PLATFORM_FEE_RATE * 100)}%`,
    text: "O comprador confirma o ingresso (ou o evento acontece) e o saldo cai na hora.",
  },
];

const CATEGORY_CARDS: {
  value: EventCategory;
  label: string;
  subtitle: string;
  icon: typeof Flame;
}[] = [
  {
    value: "FESTIVAL",
    label: "Festivais",
    subtitle: "Passaportes e dias avulsos",
    icon: Flame,
  },
  {
    value: "SHOW",
    label: "Shows",
    subtitle: "Turnês nacionais e internacionais",
    icon: Mic2,
  },
  {
    value: "FESTA",
    label: "Festas & Clubs",
    subtitle: "Eletrônica, labels e open bar",
    icon: Disc3,
  },
  {
    value: "ESPORTE",
    label: "Esportes",
    subtitle: "Finais, clássicos e arenas",
    icon: Trophy,
  },
  {
    value: "TEATRO",
    label: "Teatro & Cultura",
    subtitle: "Musicais e temporadas",
    icon: Drama,
  },
];

const testimonialsRowA = [
  {
    name: "Lucas M.",
    role: "Comprou ingresso · Laroc Club",
    quote:
      "Comprei de última hora no sábado à tarde. A transferência caiu na Ingresse em 10 minutos e só liberei o pagamento depois de ver meu nome no app.",
  },
  {
    name: "Fernanda R.",
    role: "Vendeu 2 ingressos · Allianz Parque",
    quote: `Imprevisto na semana do show e não queria arriscar golpe em grupo de rede social. Vendi rápido e paguei só ${Math.round(PLATFORM_FEE_RATE * 100)}% de taxa.`,
  },
  {
    name: "Gabriel T.",
    role: "Comprou ingresso · Ame Club",
    quote:
      "O chat dentro do pedido facilitou tudo pra combinar o e-mail da Shotgun. Zero dor de cabeça na portaria.",
  },
  {
    name: "Juliana S.",
    role: "Vendeu camarote · Rio de Janeiro",
    quote:
      "Assim que o comprador confirmou a transferência, o saldo apareceu na carteira e o Pix caiu na minha conta.",
  },
];

const testimonialsRowB = [
  {
    name: "Rafael P.",
    role: "Comprou 3 ingressos · Mineirão",
    quote:
      "Alerta de preço me avisou na hora que anunciaram abaixo do valor do lote atual. Compra super tranquila.",
  },
  {
    name: "Camila A.",
    role: "Vendeu meia-entrada · Curitiba",
    quote:
      "Subi o print do ingresso e a IA já preencheu quase tudo do anúncio. Em duas horas já tinha comprador.",
  },
  {
    name: "Thiago B.",
    role: "Comprou pista premium · São Paulo",
    quote:
      "Muito melhor que negociar no escuro. Você vê exatamente o prazo de entrega do vendedor e tem garantia real.",
  },
  {
    name: "Beatriz L.",
    role: "Indicou amigos · Belo Horizonte",
    quote:
      "Mandei meu link no grupo da faculdade e ganhei comissão nas compras que o pessoal fechou pro festival.",
  },
];

const aiPoints = [
  "Leitura automática do print do ingresso na hora de anunciar",
  "Busca em linguagem natural: escreva como você fala",
  "Estimativa de preço de referência com base nos anúncios do evento",
  "Análise de risco que prioriza a fila da moderação humana",
];

export default async function HomePage() {
  const now = new Date();

  const [events, catalogMeta, rawDeals] = await Promise.all([
    getUpcomingEvents(8),
    prisma.event.findMany({
      where: { status: "PUBLISHED", date: { gte: now } },
      select: { category: true, city: true, state: true },
    }),
    prisma.listing.findMany({
      where: {
        status: "APPROVED",
        quantity: { gt: 0 },
        event: { status: "PUBLISHED", date: { gte: now } },
      },
      orderBy: [{ absorbsBuyerFee: "desc" }, { priceCents: "asc" }],
      take: 24,
      include: {
        event: {
          select: { slug: true, title: true, date: true, city: true, state: true },
        },
        seller: { select: { name: true, verified: true } },
      },
    }),
  ]);

  // Contagem por categoria e ranking de cidades em alta
  const categoryCounts = new Map<string, number>();
  const cityCounts = new Map<string, { city: string; state: string; count: number }>();

  for (const ev of catalogMeta) {
    categoryCounts.set(ev.category, (categoryCounts.get(ev.category) ?? 0) + 1);
    const key = `${ev.city}|${ev.state}`;
    const prev = cityCounts.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      cityCounts.set(key, { city: ev.city, state: ev.state, count: 1 });
    }
  }

  const trendingCities = Array.from(cityCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  // Seleciona até 4 ofertas que caíram de preço, estão abaixo da bilheteria ou têm Selo Sem taxa
  const dealListings = rawDeals
    .filter(
      (item) =>
        item.absorbsBuyerFee ||
        (item.previousPriceCents !== null &&
          item.previousPriceCents > item.priceCents) ||
        (item.originalPriceCents !== null &&
          item.originalPriceCents > item.priceCents),
    )
    .slice(0, 4);

  const feePct = Math.round(PLATFORM_FEE_RATE * 100);
  const sellerNetPct = 100 - feePct;

  const homeFaq = [
    {
      question: "E se o vendedor não transferir o ingresso dentro do prazo?",
      answer:
        "Todo pedido pago possui um prazo máximo de entrega visível para os dois lados. Se o vendedor não registrar a transferência até o limite, o pedido é cancelado automaticamente e você recebe 100% do dinheiro de volta.",
    },
    {
      question: "Como o ingresso passa para o meu nome sem risco de cópia?",
      answer:
        "Nas principais bilheterias digitais (Ingresse, Ticketmaster/Quentro, Sympla, Shotgun e Eventim), a transferência é feita dentro do aplicativo oficial para a sua conta — invalidando imediatamente o QR Code antigo do vendedor.",
    },
    {
      question: "Quando o dinheiro é liberado para o vendedor?",
      answer: `Assim que o comprador confirma o recebimento do ingresso no pedido (ou automaticamente a partir de 24h após o evento caso não exista disputa aberta), ${sellerNetPct}% do valor anunciado fica disponível na carteira para saque via Pix.`,
    },
    {
      question: "Pago alguma coisa para anunciar meu ingresso?",
      answer: `Nada! Anunciar no Zayora é 100% gratuito. A taxa fixa de ${feePct}% só é descontada se a venda for efetivamente concluída.`,
    },
  ];

  return (
    <>
      {/* Hero com imagem de fundo escurecida + Grade Viva */}
      <section className="relative overflow-hidden border-b border-border bg-[#0b1017]">
        <Image
          src="/hero-festival.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="pointer-events-none object-cover object-center opacity-55"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0b1017]/75 via-[#0b1017]/65 to-[#0b1017]/95"
        />
        <div
          aria-hidden
          className="bg-live-grid pointer-events-none absolute inset-0 opacity-45"
        />
        <div
          aria-hidden
          className="gradient-brand pointer-events-none absolute inset-x-0 -top-44 h-96 opacity-20 blur-3xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
          <span className="ring-gradient inline-flex items-center gap-1.5 rounded-pill bg-[#121a24]/85 px-3.5 py-1 text-xs font-medium text-white backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-[color:var(--zy-purple)]" aria-hidden />
            Custódia protegida · Vendedores verificados
          </span>

          <h1 className="mt-5 max-w-3xl font-display text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-6xl">
            O jeito seguro de{" "}
            <span className="text-gradient-brand">comprar e revender</span>{" "}
            ingressos
          </h1>

          <p className="mt-5 max-w-2xl text-base text-slate-200 sm:text-lg">
            O Zayora intermedeia a negociação de ponta a ponta: o pagamento fica
            retido em custódia e o vendedor só recebe depois que o comprador
            confirma o ingresso.
          </p>

          <div className="mt-8 max-w-2xl">
            <SearchBar />
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <ButtonLink href="/eventos" size="lg">
              Ver eventos
            </ButtonLink>
            <ButtonLink href="/anunciar" variant="secondary" size="lg">
              Anunciar meu ingresso
            </ButtonLink>
          </div>

          <dl className="mt-14 grid gap-4 sm:grid-cols-3">
            {trustPoints.map(({ icon: Icon, title, text }) => (
              <SpotlightCard
                key={title}
                className="bg-surface/90 p-5 backdrop-blur-md"
              >
                <span className="ring-gradient mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-bg-elevated">
                  <Icon className="h-4.5 w-4.5 text-[color:var(--brand)]" aria-hidden />
                </span>
                <dt className="font-medium text-fg">{title}</dt>
                <dd className="mt-1 text-sm text-fg-muted">{text}</dd>
              </SpotlightCard>
            ))}
          </dl>
        </div>
      </section>

      {/* Ideia 3 — Explorar por Categoria + Cidades em Alta */}
      <section className="border-b border-border bg-bg-elevated/60">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {CATEGORY_CARDS.map(({ value, label, subtitle, icon: Icon }) => {
              const count = categoryCounts.get(value) ?? 0;
              return (
                <SpotlightLink
                  key={value}
                  href={`/eventos?categoria=${value}`}
                  className="group flex flex-col justify-between rounded-card border border-border bg-surface p-4 transition hover:-translate-y-0.5 hover:border-border-strong"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="ring-gradient inline-flex h-9 w-9 items-center justify-center rounded-xl bg-bg-elevated text-[color:var(--brand)]">
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    {count > 0 && (
                      <span className="rounded-pill bg-bg px-2 py-0.5 text-[11px] font-medium text-fg-subtle">
                        {count}
                      </span>
                    )}
                  </div>
                  <div className="mt-3">
                    <p className="font-display text-sm font-semibold text-fg group-hover:text-[color:var(--brand)] sm:text-base">
                      {label}
                    </p>
                    <p className="mt-0.5 text-xs text-fg-subtle">{subtitle}</p>
                  </div>
                </SpotlightLink>
              );
            })}
          </div>

          {trendingCities.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-medium text-fg-subtle">
                <MapPin className="h-3.5 w-3.5 text-[color:var(--brand)]" aria-hidden />
                Cidades em alta:
              </span>
              {trendingCities.map((item) => (
                <Link
                  key={`${item.city}-${item.state}`}
                  href={`/eventos?cidade=${encodeURIComponent(item.city)}`}
                  className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface px-3 py-1 text-xs font-medium text-fg-muted transition hover:border-border-strong hover:text-fg"
                >
                  <span>
                    {item.city}/{item.state}
                  </span>
                  <span className="text-[11px] text-fg-subtle">
                    ({item.count})
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Eventos em destaque */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <SectionTitle
          title="Eventos em destaque"
          description="Os próximos eventos com ingressos disponíveis na plataforma."
          action={
            <Link
              href="/eventos"
              className="inline-flex items-center gap-1 text-sm font-medium text-[color:var(--brand)] hover:underline"
            >
              Ver todos <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          }
        />

        {events.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {events.map((event) => (
              <EventCard key={event.slug} event={event} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Nenhum evento cadastrado ainda"
            description="Cadastre o primeiro evento anunciando um ingresso na plataforma."
            action={<ButtonLink href="/anunciar">Anunciar ingresso</ButtonLink>}
          />
        )}
      </section>

      {/* Ideia 2 — Caiu de Preço & Sem Taxa */}
      {dealListings.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
          <SectionTitle
            title="Caiu de preço & Sem taxa"
            description="Ingressos selecionados com tarifa zero para o comprador ou abaixo do valor anterior."
            action={
              <Link
                href="/eventos"
                className="inline-flex items-center gap-1 text-sm font-medium text-[color:var(--brand)] hover:underline"
              >
                Explorar ofertas <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            }
          />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {dealListings.map((deal) => {
              const refCents =
                deal.previousPriceCents &&
                deal.previousPriceCents > deal.priceCents
                  ? deal.previousPriceCents
                  : deal.originalPriceCents &&
                      deal.originalPriceCents > deal.priceCents
                    ? deal.originalPriceCents
                    : null;

              const discountPct = refCents
                ? Math.round(((refCents - deal.priceCents) / refCents) * 100)
                : 0;

              return (
                <SpotlightLink
                  key={deal.id}
                  href={`/eventos/${deal.event.slug}`}
                  className="group flex flex-col justify-between rounded-card border border-border bg-surface p-5 shadow-soft transition hover:-translate-y-0.5 hover:border-border-strong"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {deal.absorbsBuyerFee && (
                        <Badge tone="success">
                          <Zap className="h-3 w-3" aria-hidden />
                          Sem taxa
                        </Badge>
                      )}
                      {discountPct > 0 && (
                        <Badge tone="brand">
                          <TrendingDown className="h-3 w-3" aria-hidden />−
                          {discountPct}%
                        </Badge>
                      )}
                    </div>

                    <p className="mt-3 line-clamp-1 font-display text-base font-semibold text-fg group-hover:text-[color:var(--brand)]">
                      {deal.event.title}
                    </p>
                    <p className="mt-0.5 text-xs text-fg-subtle">
                      {formatDateShort(deal.event.date)} · {deal.event.city}/
                      {deal.event.state}
                    </p>
                    <p className="mt-2 text-xs text-fg-muted">
                      {deal.sector ? `${deal.sector} · ` : ""}
                      {formatTicketCategory(deal.ticketType)} · {deal.quantity}{" "}
                      disp.
                    </p>
                  </div>

                  <div className="mt-4 flex items-end justify-between border-t border-border pt-3.5">
                    <div>
                      {refCents ? (
                        <p className="text-xs text-fg-subtle line-through">
                          {formatBRL(refCents)}
                        </p>
                      ) : (
                        <p className="text-[11px] text-fg-subtle">Por ingresso</p>
                      )}
                      <p className="font-display text-xl font-semibold text-fg">
                        {formatBRL(deal.priceCents)}
                      </p>
                    </div>

                    <span className="inline-flex items-center gap-1 text-xs text-fg-muted">
                      {publicName(deal.seller.name)}
                      {deal.seller.verified && (
                        <BadgeCheck
                          className="h-3.5 w-3.5 text-[color:var(--success)]"
                          aria-hidden
                        />
                      )}
                    </span>
                  </div>
                </SpotlightLink>
              );
            })}
          </div>
        </section>
      )}

      {/* Custódia com Linha do Tempo com Feixe */}
      <section className="border-y border-border bg-bg-elevated">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionTitle
              title="Seu dinheiro só sai quando o ingresso chega"
              description="A custódia elimina o golpe dos dois lados: o comprador não paga no escuro e o vendedor tem garantia de recebimento."
            />

            <div className="relative pl-10">
              <div
                aria-hidden
                className="beam-line absolute bottom-3 left-3.5 top-3 w-0.5 rounded-full"
              />
              <ol className="space-y-5">
                {custodySteps.map((step, index) => (
                  <li key={step.title} className="relative">
                    <span className="gradient-brand absolute -left-10 top-0.5 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white shadow-soft">
                      {index + 1}
                    </span>
                    <p className="text-sm font-semibold text-fg">{step.title}</p>
                    <p className="mt-0.5 text-sm text-fg-muted">{step.text}</p>
                  </li>
                ))}
              </ol>
            </div>

            <ButtonLink href="/como-funciona" variant="secondary" className="mt-8">
              Simular taxas e entender tudo
            </ButtonLink>
          </div>

          <SpotlightCard className="ring-gradient p-8">
            <p className="text-sm text-fg-muted">A menor taxa do mercado</p>
            <p className="mt-2 font-display text-6xl font-semibold text-gradient-brand">
              {feePct}%
            </p>
            <p className="mt-3 text-sm text-fg-muted">
              Taxa fixa e transparente cobrada do vendedor apenas em vendas
              concluídas. Outras plataformas de revenda chegam a cobrar 20%.
            </p>
            <div className="mt-6 space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-border bg-bg px-4 py-3">
                <span className="text-sm font-medium text-fg">Zayora</span>
                <span className="font-display text-lg font-semibold text-[color:var(--success)]">
                  {feePct}%
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border bg-bg px-4 py-3">
                <span className="text-sm text-fg-muted">Outras plataformas</span>
                <span className="font-display text-lg font-semibold text-fg-muted">
                  até 20%
                </span>
              </div>
            </div>
          </SpotlightCard>
        </div>
      </section>

      {/* IA */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <AiBadge label="Inteligência Artificial" />
            <SectionTitle
              title="IA em cada etapa da negociação"
              description="Da busca ao pagamento, a inteligência artificial reduz burocracia e aumenta a segurança — sempre com revisão humana nas decisões críticas."
            />
            <ButtonLink href="/inteligencia-artificial" variant="secondary">
              Saiba mais
            </ButtonLink>
          </div>

          <ul className="grid gap-3">
            {aiPoints.map((point) => (
              <li key={point}>
                <SpotlightCard className="flex items-start gap-3 px-4 py-3.5">
                  <Sparkles
                    className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--brand)]"
                    aria-hidden
                  />
                  <span className="text-sm text-fg-muted">{point}</span>
                </SpotlightCard>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Depoimentos em Esteira Dupla */}
      <section className="border-y border-border bg-bg-elevated py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle
            title="Quem já negociou com custódia"
            description="Relatos de compradores e vendedores que trocaram o Pix no escuro pela proteção do Zayora."
          />
        </div>

        <div className="marquee-group mask-fade-edges mt-6 space-y-4 overflow-hidden">
          <div className="animate-marquee flex w-max gap-4">
            {[...testimonialsRowA, ...testimonialsRowA].map((item, idx) => (
              <Card
                key={`a-${idx}-${item.name}`}
                className="w-[320px] shrink-0 p-5 sm:w-[360px]"
              >
                <p className="text-sm leading-relaxed text-fg-muted">
                  “{item.quote}”
                </p>
                <div className="mt-4 flex items-center gap-2.5">
                  <Avatar name={item.name} size={32} />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 text-xs font-semibold text-fg">
                      {item.name}
                      <BadgeCheck
                        className="h-3.5 w-3.5 text-[color:var(--success)]"
                        aria-hidden
                      />
                    </p>
                    <p className="truncate text-[11px] text-fg-subtle">
                      {item.role}
                    </p>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <div className="animate-marquee-reverse flex w-max gap-4">
            {[...testimonialsRowB, ...testimonialsRowB].map((item, idx) => (
              <Card
                key={`b-${idx}-${item.name}`}
                className="w-[320px] shrink-0 p-5 sm:w-[360px]"
              >
                <p className="text-sm leading-relaxed text-fg-muted">
                  “{item.quote}”
                </p>
                <div className="mt-4 flex items-center gap-2.5">
                  <Avatar name={item.name} size={32} />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 text-xs font-semibold text-fg">
                      {item.name}
                      <BadgeCheck
                        className="h-3.5 w-3.5 text-[color:var(--success)]"
                        aria-hidden
                      />
                    </p>
                    <p className="truncate text-[11px] text-fg-subtle">
                      {item.role}
                    </p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Ideia 1 — Bilheterias Compatíveis (Guias de Transferência) */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <SectionTitle
          title="Compatível com transferências das principais bilheterias"
          description="Veja o passo a passo oficial para transferir e receber ingressos nominais direto no app de cada plataforma."
          action={
            <Link
              href="/bilheterias"
              className="inline-flex items-center gap-1 text-sm font-medium text-[color:var(--brand)] hover:underline"
            >
              Todos os guias <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BOX_OFFICE_GUIDES.slice(0, 6).map((guide) => (
            <SpotlightLink
              key={guide.slug}
              href={`/bilheterias/${guide.slug}`}
              className="group flex flex-col justify-between rounded-card border border-border bg-surface p-5 transition hover:-translate-y-0.5 hover:border-border-strong"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-lg font-semibold text-fg group-hover:text-[color:var(--brand)]">
                    {guide.name}
                  </span>
                  <BookOpen
                    className="h-4 w-4 shrink-0 text-fg-subtle transition group-hover:text-[color:var(--brand)]"
                    aria-hidden
                  />
                </div>
                <p className="mt-1 text-xs font-medium text-[color:var(--brand)]">
                  {guide.transferType}
                </p>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-fg-muted">
                  {guide.summary}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-fg-subtle group-hover:text-fg">
                Ler passo a passo <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </span>
            </SpotlightLink>
          ))}
        </div>

        <p className="mt-4 text-xs text-fg-subtle">
          O Zayora atua de forma independente na intermediação segura entre fãs e
          não possui vínculo comercial com as bilheterias citadas.
        </p>
      </section>

      {/* Ideia 6 — FAQ Rápido Anti-Medo + Banner Final de Conversão */}
      <section className="border-t border-border bg-bg-elevated/60 py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <SectionTitle
            title="Dúvidas rápidas antes de negociar"
            description="Transparência total sobre custódia, prazos e transferência nominal."
            action={
              <Link
                href="/como-funciona"
                className="inline-flex items-center gap-1 text-sm font-medium text-[color:var(--brand)] hover:underline"
              >
                Ver guia completo <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            }
          />

          <AccordionFAQ items={homeFaq} />

          <div className="ring-gradient relative mt-14 overflow-hidden rounded-card border border-border-strong bg-surface px-6 py-10 text-center shadow-soft sm:px-10 sm:py-12">
            <div
              aria-hidden
              className="gradient-brand pointer-events-none absolute inset-x-10 -top-24 h-44 opacity-20 blur-3xl"
            />
            <h2 className="relative font-display text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
              Pronto para comprar ou vender sem risco de golpe?
            </h2>
            <p className="relative mx-auto mt-2.5 max-w-xl text-sm text-fg-muted sm:text-base">
              Anuncie gratuitamente o ingresso que você não vai usar ou garanta
              sua entrada nos próximos eventos com pagamento 100% protegido em
              custódia.
            </p>
            <div className="relative mt-7 flex flex-wrap justify-center gap-3">
              <ButtonLink href="/eventos" size="lg">
                Explorar eventos
              </ButtonLink>
              <ButtonLink href="/anunciar" variant="secondary" size="lg">
                Anunciar ingresso grátis
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
