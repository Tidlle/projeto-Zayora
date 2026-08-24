import type { Metadata } from "next";
import { aiIsLive } from "@/lib/ai";
import { AiBadge, Card, SectionTitle } from "@/components/ui/primitives";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Inteligência Artificial",
  description:
    "Como o Zayora usa IA em cada etapa da compra e venda de ingressos — com transparência e revisão humana.",
};

const areas = [
  {
    title: "Cadastro a partir de um print",
    text: "Envie a captura de tela do ingresso e os campos do anúncio vêm preenchidos para você conferir.",
  },
  {
    title: "Busca inteligente",
    text: "Escreva como você fala: “techno em SP nesse fim de semana até 200 reais”.",
  },
  {
    title: "Estimativa de preço justo",
    text: "Comparamos cada anúncio com a mediana do evento e a proximidade da data.",
  },
  {
    title: "Verificação antifraude",
    text: "Sinais como preço muito abaixo do mercado ou conta recém-criada elevam o anúncio para revisão humana.",
  },
  {
    title: "Resumo de disputas",
    text: "A equipe de mediação recebe um resumo estruturado do caso para decidir mais rápido.",
  },
  {
    title: "Descrição de eventos",
    text: "Eventos cadastrados por usuários ganham uma descrição inicial automática.",
  },
];

const principles = [
  {
    title: "Transparência",
    text: "Sempre que a IA atua, você vê o selo de IA ao lado da informação gerada.",
  },
  {
    title: "Privacidade",
    text: "Seus dados são processados apenas para a funcionalidade específica e não são usados para treinar modelos.",
  },
  {
    title: "Humano primeiro",
    text: "A IA sugere; decisões críticas — aprovação de anúncios e disputas — passam por revisão humana.",
  },
  {
    title: "Degradação graciosa",
    text: "Se a IA estiver indisponível, a plataforma continua funcionando com regras determinísticas.",
  },
];

export default function AiPage() {
  const live = aiIsLive();

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
      <AiBadge label="Inteligência Artificial" />
      <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight text-fg sm:text-5xl">
        IA a favor de quem{" "}
        <span className="text-gradient-brand">compra e vende</span>
      </h1>
      <p className="mt-4 max-w-2xl text-fg-muted">
        O mercado de ingressos é dinâmico e cheio de atrito: golpes, preços
        injustos e burocracia. O Zayora usa inteligência artificial para reduzir
        esses problemas — sem tirar o humano do circuito.
      </p>

      <div className="mt-8 rounded-card border border-border bg-bg-elevated p-5">
        <p className="text-sm text-fg">
          <strong className="font-medium">Status nesta instalação:</strong>{" "}
          {live
            ? "camada de IA conectada à API da Claude."
            : "rodando com o provider heurístico local (nenhuma chave de API configurada)."}
        </p>
        <p className="mt-1 text-xs text-fg-subtle">
          Defina ANTHROPIC_API_KEY no .env para ativar os modelos da Claude. Sem a
          chave, todos os recursos continuam funcionando com regras locais.
        </p>
      </div>

      <section className="mt-16">
        <SectionTitle
          title="Onde a IA atua"
          description="Da busca ao pagamento, em pontos onde ela realmente economiza tempo ou aumenta a segurança."
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {areas.map((area) => (
            <Card key={area.title} className="p-5">
              <p className="font-medium text-fg">{area.title}</p>
              <p className="mt-1.5 text-sm text-fg-muted">{area.text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-16">
        <SectionTitle title="Nossos princípios com IA" />
        <div className="grid gap-4 sm:grid-cols-2">
          {principles.map((principle) => (
            <Card key={principle.title} className="p-5">
              <p className="font-medium text-fg">{principle.title}</p>
              <p className="mt-1.5 text-sm text-fg-muted">{principle.text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-16 rounded-card border border-border bg-bg-elevated px-6 py-10 text-center">
        <h2 className="font-display text-2xl font-semibold text-fg">
          Experimente o Zayora
        </h2>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/cadastro" size="lg">
            Criar conta grátis
          </ButtonLink>
          <ButtonLink href="/como-funciona" variant="secondary" size="lg">
            Como funciona
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}
