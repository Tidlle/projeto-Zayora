import type { Metadata } from "next";
import {
  BellRing,
  Gift,
  Lock,
  ScaleIcon,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { Card, SectionTitle } from "@/components/ui/primitives";
import { ButtonLink } from "@/components/ui/button";
import { PLATFORM_FEE_RATE } from "@/lib/domain";

export const metadata: Metadata = {
  title: "Como funciona",
  description:
    "Entenda a intermediação do Zayora: pagamento em custódia, entrega registrada e liberação só após a confirmação.",
};

const steps = [
  {
    title: "Vendedor anuncia o ingresso",
    text: "Cadastra preço, tipo, quantidade e, de preferência, o comprovante de compra.",
  },
  {
    title: "A plataforma revisa",
    text: "Anúncios com sinais de risco vão para a fila de revisão humana antes de aparecer no site.",
  },
  {
    title: "Comprador paga com proteção",
    text: "O valor fica retido em custódia pelo Zayora — o vendedor ainda não recebe nada.",
  },
  {
    title: "Vendedor entrega o ingresso",
    text: "Transferência na bilheteria oficial, envio do PDF ou compartilhamento de acesso, conforme combinado.",
  },
  {
    title: "Pagamento liberado",
    text: "Depois que o comprador confirma o recebimento, o valor cai na carteira do vendedor.",
  },
];

const advantages = [
  {
    icon: Lock,
    title: "Pagamento protegido",
    text: "Seu dinheiro fica em custódia até você confirmar que está tudo certo.",
  },
  {
    icon: BellRing,
    title: "Alertas de preço",
    text: "Defina o valor máximo e receba uma notificação quando aparecer ingresso.",
  },
  {
    icon: Gift,
    title: "Indique e ganhe",
    text: "Compartilhe seu link e receba comissão sobre as transações dos indicados.",
  },
  {
    icon: ScaleIcon,
    title: "Disputas mediadas",
    text: "Teve problema? Abra uma disputa e a equipe decide com base nas evidências.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-fg sm:text-5xl">
        Como funciona a{" "}
        <span className="text-gradient-brand">intermediação</span>
      </h1>
      <p className="mt-4 max-w-2xl text-fg-muted">
        O Zayora garante uma negociação segura entre vendedor e comprador. O
        pagamento fica protegido até você confirmar o recebimento do ingresso.
      </p>

      <section className="mt-14">
        <SectionTitle
          title="Passo a passo da negociação"
          description="Cada etapa é registrada pela plataforma para proteger os dois lados."
        />
        <ol className="space-y-4">
          {steps.map((step, index) => (
            <li key={step.title}>
              <Card className="flex gap-4 p-5">
                <span className="gradient-brand flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display font-bold text-white">
                  {index + 1}
                </span>
                <div>
                  <p className="font-medium text-fg">{step.title}</p>
                  <p className="mt-1 text-sm text-fg-muted">{step.text}</p>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16">
        <SectionTitle
          title="A menor taxa do mercado de revenda"
          description="Outras plataformas cobram até 20% sobre o valor do ingresso. Aqui a taxa é fixa e sai do vendedor — o comprador paga exatamente o preço anunciado."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="ring-gradient p-6">
            <p className="text-sm text-fg-muted">Zayora</p>
            <p className="mt-1 font-display text-5xl font-semibold text-gradient-brand">
              {Math.round(PLATFORM_FEE_RATE * 100)}%
            </p>
            <p className="mt-3 text-sm text-fg-muted">
              Taxa fixa e transparente, sem surpresas, cobrada apenas em vendas
              concluídas.
            </p>
          </Card>
          <Card className="p-6">
            <p className="text-sm text-fg-muted">Outras plataformas</p>
            <p className="mt-1 font-display text-5xl font-semibold text-fg-muted">
              até 20%
            </p>
            <p className="mt-3 text-sm text-fg-muted">
              Taxas que podem chegar a um quinto do valor do ingresso.
            </p>
          </Card>
        </div>
      </section>

      <section className="mt-16">
        <SectionTitle
          title="Por que o dinheiro fica retido?"
          description="A custódia garante que o vendedor só recebe depois que o comprador confirma. Isso elimina golpes dos dois lados."
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="p-5">
            <ShieldCheck
              className="mb-3 h-5 w-5 text-[color:var(--success)]"
              aria-hidden
            />
            <p className="font-medium text-fg">Proteção para o vendedor</p>
            <p className="mt-1 text-sm text-fg-muted">
              Garantia de recebimento assim que o comprador confirmar o ingresso.
            </p>
          </Card>
          <Card className="p-5">
            <Wallet className="mb-3 h-5 w-5 text-[color:var(--info)]" aria-hidden />
            <p className="font-medium text-fg">Proteção para o comprador</p>
            <p className="mt-1 text-sm text-fg-muted">
              Seu dinheiro só vai para o vendedor depois que você confirmar.
            </p>
          </Card>
          <Card className="p-5">
            <ScaleIcon
              className="mb-3 h-5 w-5 text-[color:var(--brand)]"
              aria-hidden
            />
            <p className="font-medium text-fg">Mediação de disputas</p>
            <p className="mt-1 text-sm text-fg-muted">
              Nossa equipe analisa o caso e decide com base nas evidências.
            </p>
          </Card>
        </div>
      </section>

      <section className="mt-16">
        <SectionTitle title="Vantagens exclusivas" />
        <div className="grid gap-4 sm:grid-cols-2">
          {advantages.map(({ icon: Icon, title, text }) => (
            <Card key={title} className="flex gap-4 p-5">
              <Icon
                className="mt-0.5 h-5 w-5 shrink-0 text-[color:var(--brand)]"
                aria-hidden
              />
              <div>
                <p className="font-medium text-fg">{title}</p>
                <p className="mt-1 text-sm text-fg-muted">{text}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-16 rounded-card border border-border bg-bg-elevated px-6 py-10 text-center">
        <h2 className="font-display text-2xl font-semibold text-fg">
          Pronto para negociar com segurança?
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-fg-muted">
          Crie sua conta gratuitamente e comece a comprar ou vender ingressos com
          total proteção.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/cadastro" size="lg">
            Criar conta grátis
          </ButtonLink>
          <ButtonLink href="/eventos" variant="secondary" size="lg">
            Ver eventos disponíveis
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}
