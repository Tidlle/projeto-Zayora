import type { Metadata } from "next";
import Link from "next/link";
import {
  LifeBuoy,
  Mail,
  MessageCircle,
  Shield,
  ShieldAlert,
} from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { paymentsIsLive } from "@/lib/payments";

export const metadata: Metadata = {
  title: "Fale conosco",
  description: "Canais de atendimento, mediação e privacidade (LGPD) do Zayora.",
};

const channels = [
  {
    icon: Mail,
    title: "Suporte geral por e-mail",
    text: "suporte@zayorapass.com.br — atendimento todos os dias, com resposta em até 24 horas.",
  },
  {
    icon: ShieldAlert,
    title: "Problema em um pedido",
    text: "Abra a disputa direto na página do pedido: isso congela a custódia e envia todo o histórico para a equipe de mediação.",
  },
  {
    icon: Shield,
    title: "Privacidade e LGPD (DPO)",
    text: "privacidade@zayorapass.com.br — canal direto com o Encarregado de Dados (Art. 41 da LGPD), com retorno completo em até 15 dias.",
  },
  {
    icon: MessageCircle,
    title: "Dúvidas sobre um evento",
    text: "Use a aba Comentários na página do evento ou os Guias de Bilheterias para conferir o passo a passo da transferência.",
  },
  {
    icon: LifeBuoy,
    title: "Parcerias e produtoras",
    text: "parcerias@zayorapass.com.br para produtoras, casas de eventos e bilheterias oficiais.",
  },
];

export default function ContactPage() {
  const livePayments = paymentsIsLive();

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

      <Card className="mt-8 space-y-2 p-5">
        <p className="text-sm text-fg-muted">
          Consulte também nossos documentos oficiais:{" "}
          <Link
            href="/termos"
            className="font-medium text-[color:var(--brand)] hover:underline"
          >
            Termos de Serviço
          </Link>
          ,{" "}
          <Link
            href="/privacidade"
            className="font-medium text-[color:var(--brand)] hover:underline"
          >
            Política de Privacidade (LGPD)
          </Link>{" "}
          e{" "}
          <Link
            href="/reembolso"
            className="font-medium text-[color:var(--brand)] hover:underline"
          >
            Política de Reembolso
          </Link>
          .
        </p>
        {!livePayments && (
          <p className="text-xs text-fg-subtle">
            Instalação em modo de demonstração local (sem chave do gateway Asaas
            configurada): os pagamentos e saques são simulados.
          </p>
        )}
      </Card>
    </div>
  );
}
