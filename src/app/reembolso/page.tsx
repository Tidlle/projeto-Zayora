import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/ui/legal-page";
import {
  AUTO_RELEASE_AFTER_EVENT_HOURS,
  BUYER_REVIEW_WINDOW_HOURS,
  CHECKOUT_RESERVATION_MINUTES,
  DELIVERY_CUTOFF_BEFORE_EVENT_HOURS,
  MAX_DELIVERY_WINDOW_HOURS,
  MIN_DELIVERY_WINDOW_HOURS,
  UNPAID_ORDER_EXPIRES_HOURS,
} from "@/lib/domain";

export const metadata: Metadata = {
  title: "Política de reembolso e cancelamento",
  description:
    "Regras claras de cancelamento, direito de arrependimento, prazos automáticos da custódia e mediação de disputas no Zayora.",
};

export default function RefundPolicyPage() {
  return (
    <LegalPage
      title="Política de reembolso, cancelamento e mediação"
      currentPath="/reembolso"
      updatedAt="03 de dezembro de 2026"
      intro={
        <>
          No Zayora, o dinheiro do comprador fica protegido em{" "}
          <strong className="text-fg">custódia</strong> até que o ingresso seja
          entregue e validado. Esta Política detalha exatamente quando e como
          ocorrem cancelamentos, reembolsos automáticos e disputas mediadas, em
          consonância com o Código de Defesa do Consumidor (Lei nº 8.078/1990).
        </>
      }
      sections={[
        {
          heading: "Cancelamento antes do pagamento",
          body: (
            <p>
              Enquanto o pedido estiver em <em>Aguardando pagamento</em>, tanto
              o comprador quanto o vendedor podem cancelá-lo sem qualquer custo.
              Caso o pagamento não seja confirmado em{" "}
              <strong className="text-fg">
                {CHECKOUT_RESERVATION_MINUTES} minutos
              </strong>{" "}
              na compra direta (30 minutos quando gerada fatura no gateway) ou
              em{" "}
              <strong className="text-fg">
                {UNPAID_ORDER_EXPIRES_HOURS} horas
              </strong>{" "}
              em propostas aceitas, o pedido é cancelado automaticamente e os
              ingressos voltam a ficar disponíveis no anúncio.
            </p>
          ),
        },
        {
          heading: "Cancelamento e arrependimento antes do envio do ingresso",
          body: (
            <>
              <p>
                <strong className="text-fg">Pelo comprador:</strong> enquanto o
                pedido estiver no status <em>Pago — em custódia</em> (antes de o
                vendedor registrar o envio/transferência do ingresso), o
                comprador pode cancelar a compra diretamente na página do pedido,
                exercendo seu direito de desistência/arrependimento (Art. 49 do
                CDC) com reembolso integral do valor pago no pedido.
              </p>
              <p>
                <strong className="text-fg">Pelo vendedor:</strong> uma vez
                confirmado o pagamento pelo comprador, o vendedor{" "}
                <strong className="text-fg">
                  não pode cancelar unilateralmente o pedido
                </strong>
                . Caso tenha ocorrido força maior que impeça a entrega, o
                vendedor deve comunicar no chat e abrir disputa para que a
                equipe devolva integralmente o valor ao comprador e avalie a
                conta anunciante.
              </p>
            </>
          ),
        },
        {
          heading: "Reembolso automático por falta de entrega no prazo",
          body: (
            <p>
              O vendedor deve transferir o ingresso e registrar a entrega no
              pedido dentro do menor prazo entre{" "}
              <strong className="text-fg">
                {MAX_DELIVERY_WINDOW_HOURS} horas após o pagamento
              </strong>{" "}
              ou{" "}
              <strong className="text-fg">
                {DELIVERY_CUTOFF_BEFORE_EVENT_HOURS} horas antes do evento
              </strong>{" "}
              (respeitada janela mínima de{" "}
              <strong className="text-fg">
                {MIN_DELIVERY_WINDOW_HOURS} horas
              </strong>
              ). Caso esse prazo vença sem registro de entrega, a rotina
              automática da custódia encerra o pedido e{" "}
              <strong className="text-fg">
                reembolsa integralmente o comprador
              </strong>
              , sem necessidade de solicitar suporte.
            </p>
          ),
        },
        {
          heading: "Após o registro da entrega: conferência e abertura de disputa",
          body: (
            <>
              <p>
                Depois que o vendedor registra a entrega (status{" "}
                <em>Ingresso enviado</em>), o cancelamento direto é bloqueado
                para proteger o vendedor que já transferiu a titularidade do
                ingresso.
              </p>
              <p>
                Se você não recebeu a transferência, recebeu setor/modalidade
                divergente do anunciado ou teve o ingresso recusado na entrada
                do evento, clique em{" "}
                <strong className="text-fg">
                  “Tive um problema com este pedido”
                </strong>{" "}
                na página do pedido antes do encerramento da janela de revisão
                (o maior prazo entre{" "}
                <strong className="text-fg">
                  {AUTO_RELEASE_AFTER_EVENT_HOURS} horas após o evento
                </strong>{" "}
                e{" "}
                <strong className="text-fg">
                  {BUYER_REVIEW_WINDOW_HOURS} horas após o envio
                </strong>
                ).
              </p>
              <p>
                Abrir uma disputa <strong className="text-fg">congela imediatamente</strong>{" "}
                a liberação automática do pagamento até a decisão humana da
                nossa equipe de mediação.
              </p>
            </>
          ),
        },
        {
          heading: "Como funciona a mediação de disputas",
          body: (
            <>
              <p>
                Nossa equipe analisa todo o histórico auditável do pedido:
                mensagens trocadas no chat interno, comprovantes de compra
                anexados, prints/arquivos de transferência na bilheteria oficial
                e eventuais evidências da portaria do evento.
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-fg">
                    Decisão a favor do comprador:
                  </strong>{" "}
                  o pedido muda para <em>Reembolsado</em> e 100% do valor pago
                  pelo comprador é devolvido.
                </li>
                <li>
                  <strong className="text-fg">
                    Decisão a favor do vendedor:
                  </strong>{" "}
                  comprovada a entrega regular e válida do ingresso conforme o
                  anúncio, a custódia é liberada ao vendedor.
                </li>
              </ul>
              <p>
                Negociações ou pagamentos feitos por fora da plataforma (ex.:
                Pix direto ao vendedor) não estão cobertos pela proteção da
                custódia.
              </p>
            </>
          ),
        },
        {
          heading: "Eventos cancelados ou adiados pela produtora",
          body: (
            <p>
              Caso um evento seja oficialmente cancelado antes da liberação da
              custódia, o pedido em andamento pode ser colocado em disputa para
              estorno integral ao comprador, cabendo ao vendedor titular original
              receber o reembolso primário junto à bilheteria oficial. Após a
              conclusão do pedido e transferência definitiva de titularidade na
              bilheteria oficial, eventuais políticas de adiamento ou reembolso
              do evento seguem as regras da organizadora/bilheteria oficial onde
              o ingresso já se encontra em nome do comprador.
            </p>
          ),
        },
        {
          heading: "Forma e prazo de devolução dos valores",
          body: (
            <>
              <p>
                Quando um pedido é reembolsado (por cancelamento elegível, prazo
                expirado ou disputa decidida a favor do comprador), nenhuma taxa
                de serviço é cobrada do vendedor nem retida pelo Zayora:
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-fg">Pagamentos via Pix:</strong> o
                  estorno é processado para a mesma conta de origem, em regra de
                  forma imediata ou em até 1 dia útil conforme o banco recebedor.
                </li>
                <li>
                  <strong className="text-fg">
                    Pagamentos via Cartão de Crédito:
                  </strong>{" "}
                  o cancelamento é enviado à operadora imediatamente, podendo
                  constar como crédito na fatura aberta ou na subsequente, de
                  acordo com o fechamento do banco emissor.
                </li>
              </ul>
              <p>
                Em caso de dúvidas sobre um pedido específico, acesse{" "}
                <Link
                  href="/conta/compras"
                  className="font-medium text-[color:var(--brand)] hover:underline"
                >
                  Minhas compras
                </Link>{" "}
                ou consulte nossos canais em{" "}
                <Link
                  href="/fale-conosco"
                  className="font-medium text-[color:var(--brand)] hover:underline"
                >
                  Fale conosco
                </Link>
                .
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
