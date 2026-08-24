import Link from "next/link";
import {
  ArrowRight,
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
import { AiBadge, Card, EmptyState, SectionTitle } from "@/components/ui/primitives";
import { PLATFORM_FEE_RATE } from "@/lib/domain";

const trustPoints = [
  {
    icon: CreditCard,
    title: "Pagamento seguro",
    text: "Transações processadas em ambiente criptografado, com registro de cada etapa.",
  },
  {
    icon: Lock,
    title: "Dinheiro protegido",
    text: "O valor fica em custódia e só é liberado quando você confirma o recebimento.",
  },
  {
    icon: Headphones,
    title: "Suporte todos os dias",
    text: "Time de mediação disponível para resolver disputas com base em evidências.",
  },
];

const aiPoints = [
  "Cadastro de anúncio a partir de um print do ingresso",
  "Busca em linguagem natural: “techno em SP nesse fds”",
  "Estimativa de preço justo comparada ao mercado do evento",
  "Camada extra de verificação antifraude antes de publicar",
];

export default async function HomePage() {
  const [events, partners] = await Promise.all([
    getUpcomingEvents(8),
    prisma.partner.findMany({ orderBy: { name: "asc" }, take: 8 }),
  ]);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="gradient-brand pointer-events-none absolute inset-x-0 -top-40 h-80 opacity-20 blur-3xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
          <span className="ring-gradient inline-flex items-center gap-1.5 rounded-pill bg-bg-elevated px-3 py-1 text-xs font-medium text-fg">
            <Sparkles className="h-3.5 w-3.5 text-[color:var(--brand)]" aria-hidden />
            Ingressos com segurança garantida
          </span>

          <h1 className="mt-5 max-w-3xl font-display text-4xl font-semibold leading-[1.1] tracking-tight text-fg sm:text-6xl">
            O jeito seguro de{" "}
            <span className="text-gradient-brand">comprar e revender</span>{" "}
            ingressos
          </h1>

          <p className="mt-5 max-w-2xl text-base text-fg-muted sm:text-lg">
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
              <Card key={title} className="p-5">
                <span className="ring-gradient mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-bg-elevated">
                  <Icon className="h-4.5 w-4.5 text-[color:var(--brand)]" aria-hidden />
                </span>
                <dt className="font-medium text-fg">{title}</dt>
                <dd className="mt-1 text-sm text-fg-muted">{text}</dd>
              </Card>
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

      {/* Custódia */}
      <section className="border-y border-border bg-bg-elevated">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionTitle
              title="Seu dinheiro só sai quando o ingresso chega"
              description="A custódia elimina o golpe dos dois lados: o comprador não paga no escuro e o vendedor tem garantia de recebimento."
            />
            <ol className="space-y-4">
              {[
                "O vendedor anuncia o ingresso com preço e comprovante.",
                "Nossa equipe revisa e publica o anúncio.",
                "O comprador paga e o valor fica retido pelo Zayora.",
                "O vendedor entrega o ingresso pela plataforma.",
                "O comprador confirma e o pagamento é liberado.",
              ].map((step, index) => (
                <li key={step} className="flex gap-3.5">
                  <span className="gradient-brand flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <p className="pt-1 text-sm text-fg-muted">{step}</p>
                </li>
              ))}
            </ol>
            <ButtonLink href="/como-funciona" variant="secondary" className="mt-8">
              Entender a intermediação
            </ButtonLink>
          </div>

          <Card className="ring-gradient p-8">
            <p className="text-sm text-fg-muted">A menor taxa do mercado</p>
            <p className="mt-2 font-display text-6xl font-semibold text-gradient-brand">
              {Math.round(PLATFORM_FEE_RATE * 100)}%
            </p>
            <p className="mt-3 text-sm text-fg-muted">
              Taxa fixa e transparente cobrada do vendedor por venda concluída.
              Outras plataformas de revenda chegam a cobrar 20%.
            </p>
            <div className="mt-6 space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-border bg-bg px-4 py-3">
                <span className="text-sm font-medium text-fg">Zayora</span>
                <span className="font-display text-lg font-semibold text-[color:var(--success)]">
                  3%
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border bg-bg px-4 py-3">
                <span className="text-sm text-fg-muted">Outras plataformas</span>
                <span className="font-display text-lg font-semibold text-fg-muted">
                  até 20%
                </span>
              </div>
            </div>
          </Card>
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
              <li
                key={point}
                className="flex items-start gap-3 rounded-card border border-border bg-surface px-4 py-3.5"
              >
                <Sparkles
                  className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--brand)]"
                  aria-hidden
                />
                <span className="text-sm text-fg-muted">{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Parceiros */}
      {partners.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
          <SectionTitle
            title="Parceiros"
            description="Produtoras e casas de eventos que trabalham com o Zayora."
            action={
              <Link
                href="/parceiros"
                className="inline-flex items-center gap-1 text-sm font-medium text-[color:var(--brand)] hover:underline"
              >
                Ver todos <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            }
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {partners.map((partner) => (
              <Card
                key={partner.id}
                className="flex items-center justify-center px-4 py-8 text-center"
              >
                <span className="font-display text-lg font-semibold text-fg-muted">
                  {partner.name}
                </span>
              </Card>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
