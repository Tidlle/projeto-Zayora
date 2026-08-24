import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy, Mail, MessageCircle, ShieldAlert } from "lucide-react";
import { Card } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Fale conosco",
  description: "Canais de atendimento do Zayora.",
};

const channels = [
  {
    icon: Mail,
    title: "Suporte por e-mail",
    text: "suporte@zayora.com — respondemos em até 24 horas, todos os dias.",
  },
  {
    icon: ShieldAlert,
    title: "Problema em um pedido",
    text: "Abra a disputa direto na página do pedido: assim a equipe recebe todo o histórico junto.",
  },
  {
    icon: MessageCircle,
    title: "Dúvidas sobre um evento",
    text: "Use a aba Comentários na página do evento — outros compradores costumam responder rápido.",
  },
  {
    icon: LifeBuoy,
    title: "Parcerias e imprensa",
    text: "parcerias@zayora.com para produtoras, casas de eventos e bilheterias.",
  },
];

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-fg sm:text-4xl">
        Fale conosco
      </h1>
      <p className="mt-3 text-fg-muted">
        Escolha o canal que melhor resolve o seu caso. Se o assunto for um pedido
        em andamento, começar pela disputa acelera muito a análise.
      </p>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {channels.map(({ icon: Icon, title, text }) => (
          <Card key={title} className="p-5">
            <Icon className="mb-3 h-5 w-5 text-[color:var(--brand)]" aria-hidden />
            <p className="font-medium text-fg">{title}</p>
            <p className="mt-1 text-sm text-fg-muted">{text}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-8 p-5">
        <p className="text-sm text-fg-muted">
          Este é um projeto de demonstração: os endereços acima são fictícios e
          nenhum pagamento real é processado. Veja os{" "}
          <Link href="/termos" className="text-[color:var(--brand)] hover:underline">
            termos de uso
          </Link>{" "}
          e a{" "}
          <Link
            href="/privacidade"
            className="text-[color:var(--brand)] hover:underline"
          >
            política de privacidade
          </Link>
          .
        </p>
      </Card>
    </div>
  );
}
