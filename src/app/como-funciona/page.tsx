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
import { AccordionFAQ, SpotlightCard } from "@/components/ui/interactive";
import { ButtonLink } from "@/components/ui/button";
import { PLATFORM_FEE_RATE } from "@/lib/domain";
import { FeeCalculator } from "./fee-calculator";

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
    text: "Compartilhe seu link e receba 20% da nossa taxa em cada compra concluída pelos seus indicados.",
  },
  {
    icon: ScaleIcon,
    title: "Disputas e reembolso claro",
    text: "Teve problema? Abra uma disputa e nossa equipe decide com base nas evidências registradas.",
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
        <div className="relative pl-12">
          <div
            aria-hidden
            className="beam-line absolute bottom-4 left-4 top-4 w-0.5 rounded-full"
          />
          <ol className="space-y-4">
            {steps.map((step, index) => (
              <li key={step.title} className="relative">
                <span className="gradient-brand absolute -left-12 top-4 flex h-9 w-9 items-center justify-center rounded-full font-display font-bold text-white shadow-soft">
                  {index + 1}
                </span>
                <SpotlightCard className="p-5">
                  <p className="font-medium text-fg">{step.title}</p>
                  <p className="mt-1 text-sm text-fg-muted">{step.text}</p>
                </SpotlightCard>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mt-16">
        <SectionTitle
          title="A menor taxa do mercado de revenda"
          description={`Outras plataformas chegam a cobrar até 20% de taxa de serviço. No Zayora a taxa de intermediação é fixa em ${Math.round(PLATFORM_FEE_RATE * 100)}% do vendedor e ${Math.round(PLATFORM_FEE_RATE * 100)}% do comprador (mais a tarifa operacional do meio de pagamento escolhido no checkout).`}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="ring-gradient p-6">
            <p className="text-sm text-fg-muted">Zayora</p>
            <p className="mt-1 font-display text-5xl font-semibold text-gradient-brand">
              {Math.round(PLATFORM_FEE_RATE * 100)}% + {Math.round(PLATFORM_FEE_RATE * 100)}%
            </p>
            <p className="mt-3 text-sm text-fg-muted">
              {Math.round(PLATFORM_FEE_RATE * 100)}% do vendedor e{" "}
              {Math.round(PLATFORM_FEE_RATE * 100)}% do comprador, cobrada apenas em vendas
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

        <div className="mt-6">
          <FeeCalculator />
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

      <section className="mt-16">
        <SectionTitle
          title="Perguntas frequentes"
          description="As respostas diretas para as dúvidas mais comuns antes de negociar."
        />
        <AccordionFAQ
          items={[
            {
              question: "Quando o vendedor recebe o dinheiro da venda?",
              answer:
                "O pagamento é liberado imediatamente assim que o comprador confirma que recebeu o ingresso em seu nome, ou automaticamente a partir de 24 horas após o evento caso nenhuma disputa tenha sido aberta.",
            },
            {
              question: "E se o vendedor não enviar o ingresso dentro do prazo?",
              answer:
                "Todo pedido pago possui um cronômetro visível para as duas partes. Se o vendedor não registrar a entrega dentro do prazo limite, o sistema cancela o pedido sozinho e estorna 100% do valor ao comprador.",
            },
            {
              question: "Como funciona a transferência do ingresso para o meu nome?",
              answer:
                "Na maioria das bilheterias oficiais (Ingresse, Ticketmaster, Sympla, Shotgun, Eventim e Guichê Web), o vendedor transfere a titularidade pelo próprio aplicativo oficial usando o e-mail que você informar no chat do pedido — invalidando o código antigo.",
            },
            {
              question: "Posso vender apenas o par ou lote fechado de ingressos?",
              answer:
                "Sim! Ao anunciar 2 ou mais ingressos, você pode marcar a opção 'Só vende junto' para impedir compras avulsas e vender o pacote completo de uma vez.",
            },
            {
              question: "Como funcionam os saques da carteira?",
              answer: `Assim que a venda é concluída, ${100 - Math.round(PLATFORM_FEE_RATE * 100)}% do valor anunciado entra no seu saldo disponível. Basta cadastrar seu CPF e chave Pix no perfil e solicitar o saque (mínimo de R$ 10,00).`,
            },
          ]}
        />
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
