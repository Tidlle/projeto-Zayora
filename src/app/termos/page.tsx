import type { Metadata } from "next";
import { LegalPage } from "@/components/ui/legal-page";

export const metadata: Metadata = {
  title: "Termos de uso",
  description: "Regras de uso da plataforma Zayora.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Termos de uso"
      updatedAt="24 de agosto de 2026"
      intro="Este é um documento de demonstração escrito para o projeto Zayora. Antes de operar comercialmente, ele precisa ser revisado por profissionais de direito."
      sections={[
        {
          heading: "O que é o Zayora",
          body: (
            <p>
              O Zayora é um marketplace que intermedeia a negociação de ingressos
              entre pessoas. Não somos a bilheteria oficial nem a organizadora dos
              eventos: atuamos como intermediários de pagamento e como canal de
              comunicação entre comprador e vendedor.
            </p>
          ),
        },
        {
          heading: "Conta e responsabilidade",
          body: (
            <>
              <p>
                Para comprar ou vender é preciso criar uma conta com dados
                verdadeiros. Você é responsável por manter sua senha em sigilo e
                por toda atividade realizada na sua conta.
              </p>
              <p>
                Contas com indícios de fraude podem ser suspensas enquanto durar a
                análise.
              </p>
            </>
          ),
        },
        {
          heading: "Anúncios",
          body: (
            <>
              <p>
                Ao anunciar, você declara ser o titular legítimo do ingresso e ter
                condições de transferi-lo. Anúncios podem ser recusados quando não
                atendem aos critérios de segurança da plataforma.
              </p>
              <p>
                É proibido anunciar ingressos falsos, duplicados, já utilizados ou
                obtidos de forma ilícita.
              </p>
            </>
          ),
        },
        {
          heading: "Pagamento e custódia",
          body: (
            <>
              <p>
                O valor pago pelo comprador fica retido pela plataforma até que a
                entrega seja confirmada. Só então o valor, descontada a taxa de
                serviço de 3%, é creditado ao vendedor.
              </p>
              <p>
                Nesta versão de demonstração nenhum pagamento real é processado.
              </p>
            </>
          ),
        },
        {
          heading: "Disputas",
          body: (
            <p>
              Comprador e vendedor podem abrir uma disputa enquanto o pedido
              estiver em andamento. A equipe de mediação analisa as evidências
              registradas na plataforma e decide pela liberação do pagamento ou
              pelo reembolso.
            </p>
          ),
        },
        {
          heading: "Cancelamento de eventos",
          body: (
            <p>
              Se o evento for cancelado pelo organizador, o reembolso segue a
              política da bilheteria oficial. A plataforma auxilia na mediação,
              mas não substitui o organizador do evento.
            </p>
          ),
        },
        {
          heading: "Alterações destes termos",
          body: (
            <p>
              Podemos atualizar estes termos. Mudanças relevantes são comunicadas
              por notificação na plataforma antes de entrarem em vigor.
            </p>
          ),
        },
      ]}
    />
  );
}
