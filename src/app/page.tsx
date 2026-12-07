import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CreditCard,
  Headphones,
  Lock,
  Sparkles,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getUpcomingEvents } from "@/lib/queries";
import { EventCard } from "@/components/events/event-card";
import { SearchBar } from "@/components/layout/search-bar";
import { ButtonLink } from "@/components/ui/button";
import {
  AiBadge,
  Avatar,
  Card,
  EmptyState,
  SectionTitle,
} from "@/components/ui/primitives";
import { SpotlightCard } from "@/components/ui/interactive";
import { PLATFORM_FEE_RATE } from "@/lib/domain";

const trustPoints = [
  {
    icon: CreditCard,
    title: "Pagamento seguro",
    text: "Pix ou cartão com rastreio completo em cada etapa do pedido.",
  },
  {
    icon: Lock,
    title: "Dinheiro protegido",
    text: "O valor fica em custódia e só é liberado quando você confirma o ingresso.",
  },
  {
    icon: Headphones,
    title: "Mediação humana",
    text: "Time dedicado todos os dias para resolver qualquer divergência com provas.",
  },
];

const aiPoints = [
  "Cadastro de anúncio a partir de um print do ingresso",
  "Busca em linguagem natural: “techno em SP nesse fds”",
  "Estimativa de preço justo comparada ao mercado do evento",
  "Camada extra de verificação antifraude antes de publicar",
];

const custodySteps = [
  {
    title: "Anúncio com identidade validada",
    text: "O vendedor confirma CPF e WhatsApp e cadastra o ingresso com preço e comprovante.",
  },
  {
    title: "Checagem antifraude",
    text: "A IA avalia o preço frente ao mercado e encaminha sinais de risco para revisão humana.",
  },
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
    quote:
      `Imprevisto na semana do show e não queria arriscar golpe em grupo de rede social. Vendi rápido e paguei só ${Math.round(PLATFORM_FEE_RATE * 100)}% de taxa.`,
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
      "Subi o print do ingresso, a IA já preencheu o evento e no dia seguinte o Pix caiu direto na minha chave.",
  },
];

const testimonialsRowB = [
  {
    name: "Pedro H.",
    role: "Comprou meia-entrada · Mineirão",
    quote:
      "Ativei o alerta de preço em R$ 150 e recebi aviso assim que alguém baixou o valor. Experiência impecável.",
  },
  {
    name: "Camila V.",
    role: "Vendeu lote · Curitiba",
    quote:
      "Marquei a opção 'só vende junto' para os dois ingressos que eu tinha e vendi o par fechado em menos de duas horas.",
  },
  {
    name: "Rafael A.",
    role: "Comprou pista · Espaço Unimed",
    quote:
      "Saber que o dinheiro só sai depois que o ingresso está na minha conta oficial muda completamente a confiança.",
  },
  {
    name: "Beatriz L.",
    role: "Indicou amigos · São Paulo",
    quote:
      "Mandei meu link no grupo da galera que vai em festival e todo mês pinga comissão na carteira.",
  },
];

export default async function HomePage() {
  const [events, partners] = await Promise.all([
    getUpcomingEvents(8),
    prisma.partner.findMany({ orderBy: { name: "asc" }, take: 12 }),
  ]);

  const partnerTrack = partners.length ? [...partners, ...partners, ...partners] : [];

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
            description="Rode `npm run db:seed` para popular a plataforma com dados de exemplo, ou cadastre o primeiro evento anunciando um ingresso."
            action={<ButtonLink href="/anunciar">Anunciar ingresso</ButtonLink>}
          />
        )}
      </section>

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
              Entender a intermediação
            </ButtonLink>
          </div>

          <SpotlightCard className="ring-gradient p-8">
            <p className="text-sm text-fg-muted">A menor taxa do mercado</p>
            <p className="mt-2 font-display text-6xl font-semibold text-gradient-brand">
              {Math.round(PLATFORM_FEE_RATE * 100)}%
            </p>
            <p className="mt-3 text-sm text-fg-muted">
              Taxa fixa e transparente cobrada do vendedor apenas em vendas
              concluídas. Outras plataformas de revenda chegam a cobrar 20%.
            </p>
            <div className="mt-6 space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-border bg-bg px-4 py-3">
                <span className="text-sm font-medium text-fg">Zayora</span>
                <span className="font-display text-lg font-semibold text-[color:var(--success)]">
                  {Math.round(PLATFORM_FEE_RATE * 100)}%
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
      <section className="border-t border-border bg-bg-elevated py-16">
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

      {/* Parceiros em Esteira Infinita */}
      {partners.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionTitle
            title="Parceiros"
            description="Produtoras e casas de eventos conectadas ao ecossistema Zayora."
            action={
              <Link
                href="/parceiros"
                className="inline-flex items-center gap-1 text-sm font-medium text-[color:var(--brand)] hover:underline"
              >
                Ver todos <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            }
          />
          <div className="marquee-group mask-fade-edges overflow-hidden">
            <div className="animate-marquee flex w-max gap-4">
              {partnerTrack.map((partner, idx) => (
                <Card
                  key={`${partner.id}-${idx}`}
                  className="flex min-w-[220px] items-center justify-center px-6 py-6 text-center transition hover:border-border-strong"
                >
                  <span className="font-display text-base font-semibold text-fg-muted">
                    {partner.name}
                  </span>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
