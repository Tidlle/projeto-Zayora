import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/ui/legal-page";
import { formatBRL } from "@/lib/format";
import {
  AUTO_RELEASE_AFTER_EVENT_HOURS,
  BUYER_REVIEW_WINDOW_HOURS,
  CARD_GATEWAY_FIXED_CENTS,
  CARD_GATEWAY_RATE,
  CHECKOUT_RESERVATION_MINUTES,
  DELIVERY_CUTOFF_BEFORE_EVENT_HOURS,
  MAX_DELIVERY_WINDOW_HOURS,
  MIN_DELIVERY_WINDOW_HOURS,
  MIN_WITHDRAW_CENTS,
  OFFER_EXPIRES_HOURS,
  PIX_GATEWAY_FEE_CENTS,
  PLATFORM_FEE_RATE,
  REFERRAL_SHARE_RATE,
  UNPAID_ORDER_EXPIRES_HOURS,
} from "@/lib/domain";

export const metadata: Metadata = {
  title: "Termos de serviço",
  description:
    "Condições gerais de uso, custódia, taxas, prazos e responsabilidades na plataforma Zayora.",
};

export default function TermsPage() {
  const feePct = Math.round(PLATFORM_FEE_RATE * 100);
  const sellerNetPct = 100 - feePct;
  const referralPct = Math.round(REFERRAL_SHARE_RATE * 100);
  const cardRatePct = (CARD_GATEWAY_RATE * 100).toFixed(2).replace(".", ",");

  return (
    <LegalPage
      title="Termos de serviço"
      currentPath="/termos"
      updatedAt="03 de dezembro de 2026"
      intro={
        <>
          Estes Termos de Serviço regulam o acesso e a utilização da plataforma{" "}
          <strong className="text-fg">Zayora</strong>, em conformidade com o
          Código Civil (Lei nº 10.406/2002), o Código de Defesa do Consumidor
          (Lei nº 8.078/1990), o Marco Civil da Internet (Lei nº 12.965/2014) e
          a Lei Geral de Proteção de Dados Pessoais — LGPD (Lei nº 13.709/2018).
          Ao criar uma conta ou negociar na plataforma, você declara ter lido e
          concordado integralmente com estes Termos, com a{" "}
          <Link
            href="/privacidade"
            className="font-medium text-[color:var(--brand)] hover:underline"
          >
            Política de Privacidade
          </Link>{" "}
          e com a{" "}
          <Link
            href="/reembolso"
            className="font-medium text-[color:var(--brand)] hover:underline"
          >
            Política de Reembolso
          </Link>
          .
        </>
      }
      sections={[
        {
          heading: "Natureza do serviço e independência",
          body: (
            <>
              <p>
                O Zayora é uma plataforma tecnológica de intermediação{" "}
                <em>peer-to-peer</em> (entre pessoas físicas) para compra e
                revenda secundária de ingressos de eventos culturais, musicais,
                teatrais e esportivos, operando exclusivamente com{" "}
                <strong className="text-fg">pagamento protegido em custódia</strong>.
              </p>
              <p>
                <strong className="text-fg">
                  Não somos a bilheteria oficial nem a produtora ou organizadora
                  dos eventos.
                </strong>{" "}
                Os preços dos ingressos anunciados são definidos livremente
                pelos vendedores, podendo ser inferiores, iguais ou superiores
                ao valor de face praticado no canal primário.
              </p>
            </>
          ),
        },
        {
          heading: "Elegibilidade, cadastro único por CPF e verificação",
          body: (
            <>
              <p>
                O uso da plataforma é restrito a pessoas físicas maiores de{" "}
                <strong className="text-fg">18 (dezoito) anos</strong> e
                plenamente capazes. É permitida estritamente{" "}
                <strong className="text-fg">1 (uma) conta por CPF</strong>.
              </p>
              <p>
                Qualquer usuário cadastrado pode comprar e criar alertas de
                preço. Para <strong className="text-fg">publicar anúncios</strong>{" "}
                ou <strong className="text-fg">solicitar saques</strong>, é
                obrigatório validar um CPF válido e único e um número de
                WhatsApp ativo, ativando imediatamente o selo de{" "}
                <em>Identidade verificada</em>.
              </p>
              <p>
                Você é responsável pela veracidade dos dados informados e pela
                guarda da sua senha. Contas com indícios de fraude, falsidade
                ideológica ou multiplicidade cadastral poderão ser suspensas
                preventivamente.
              </p>
            </>
          ),
        },
        {
          heading: "Regras para anunciar ingressos e moderação",
          body: (
            <>
              <p>
                Ao publicar um anúncio (valor mínimo de R$ 5,00 e limite de 1 a
                20 ingressos por anúncio), o vendedor declara ser o legítimo
                titular dos ingressos e possuir plenas condições de transferi-los
                dentro do prazo estipulado. Quando anunciar 2 ou mais unidades,
                o vendedor pode optar por vender unidades avulsas ou apenas o
                lote fechado (<em>“Só vende junto”</em>).
              </p>
              <p>
                Todos os anúncios passam por análise antifraude automatizada e,
                quando identificados sinais elevados de risco (como preço muito
                abaixo da mediana ou ausência de comprovante), seguem para{" "}
                <strong className="text-fg">fila de moderação humana</strong>{" "}
                antes de ficarem visíveis no site.
              </p>
              <p>
                É terminantemente proibido anunciar ingressos falsos,
                adulterados, duplicados, cortesias intransferíveis vedadas pelo
                organizador, ingressos já utilizados ou negociar fora do
                ambiente seguro do pedido.
              </p>
            </>
          ),
        },
        {
          heading: "Propostas, reserva de checkout e pagamento",
          body: (
            <>
              <p>
                Em compras diretas, ao clicar em <em>Comprar</em>, os ingressos
                ficam reservados exclusivamente para o comprador por{" "}
                <strong className="text-fg">
                  {CHECKOUT_RESERVATION_MINUTES} minutos
                </strong>{" "}
                (estendidos por 30 minutos quando gerada cobrança externa no
                gateway). Decorrido esse prazo sem confirmação de pagamento, o
                pedido expira automaticamente e o estoque retorna ao anúncio.
              </p>
              <p>
                Nos anúncios que aceitam negociação, o comprador pode enviar uma
                proposta de valor menor que o anunciado, com validade de{" "}
                <strong className="text-fg">{OFFER_EXPIRES_HOURS} horas</strong>.
                Caso aceita pelo vendedor, o comprador dispõe de{" "}
                <strong className="text-fg">
                  {UNPAID_ORDER_EXPIRES_HOURS} horas
                </strong>{" "}
                para concluir o pagamento.
              </p>
            </>
          ),
        },
        {
          heading: "Taxas de serviço e processamento",
          body: (
            <>
              <p>
                <strong className="text-fg">Do vendedor:</strong> o Zayora cobra
                taxa fixa de intermediação de{" "}
                <strong className="text-fg">{feePct}%</strong> sobre o subtotal
                dos ingressos, descontada exclusivamente em vendas concluídas (o
                vendedor recebe <strong className="text-fg">{sellerNetPct}%</strong>{" "}
                líquidos na carteira). Anunciar é gratuito.
              </p>
              <p>
                <strong className="text-fg">Do comprador:</strong> o Zayora{" "}
                <strong className="text-fg">não cobra taxa de serviço</strong>{" "}
                do comprador. Incide apenas a tarifa operacional do meio de
                pagamento escolhido no checkout, exibida de forma transparente
                antes da confirmação:{" "}
                <strong className="text-fg">
                  {formatBRL(PIX_GATEWAY_FEE_CENTS)}
                </strong>{" "}
                fixos no Pix ou{" "}
                <strong className="text-fg">
                  {formatBRL(CARD_GATEWAY_FIXED_CENTS)} + {cardRatePct}%
                </strong>{" "}
                no Cartão de Crédito. Quando o vendedor ativa opcionalmente o
                recurso <em>“Sem taxa”</em> no anúncio, essa tarifa operacional
                do meio de pagamento passa a ser custeada pelo próprio vendedor
                (descontada do repasse líquido na conclusão) e o comprador paga
                apenas o subtotal dos ingressos.
              </p>
            </>
          ),
        },
        {
          heading: "Custódia, prazos de entrega e liberação do valor",
          body: (
            <>
              <p>
                Confirmado o pagamento, o pedido entra no estado{" "}
                <em>Pago — em custódia</em>. O vendedor obriga-se a realizar a
                transferência/envio do ingresso e registrá-la no pedido dentro
                do menor prazo entre{" "}
                <strong className="text-fg">
                  {MAX_DELIVERY_WINDOW_HOURS} horas após o pagamento
                </strong>{" "}
                ou{" "}
                <strong className="text-fg">
                  {DELIVERY_CUTOFF_BEFORE_EVENT_HOURS} horas antes do início do
                  evento
                </strong>{" "}
                (garantida janela mínima de{" "}
                <strong className="text-fg">
                  {MIN_DELIVERY_WINDOW_HOURS} horas
                </strong>{" "}
                em compras de última hora).
              </p>
              <p>
                O valor líquido ({sellerNetPct}%) é liberado na carteira do
                vendedor quando ocorrer qualquer uma das hipóteses: (a)
                confirmação expressa de recebimento pelo comprador; (b)
                automaticamente após o evento, respeitado o maior prazo entre{" "}
                <strong className="text-fg">
                  {AUTO_RELEASE_AFTER_EVENT_HOURS} horas após a data do evento
                </strong>{" "}
                e{" "}
                <strong className="text-fg">
                  {BUYER_REVIEW_WINDOW_HOURS} horas após o registro da entrega
                </strong>
                , desde que não haja disputa aberta; ou (c) decisão final de
                disputa favorável ao vendedor.
              </p>
            </>
          ),
        },
        {
          heading: "Carteira digital, saques via Pix e programa Indique e Ganhe",
          body: (
            <>
              <p>
                Os valores liberados ficam disponíveis na carteira digital do
                usuário e podem ser sacados via Pix a partir de{" "}
                <strong className="text-fg">
                  {formatBRL(MIN_WITHDRAW_CENTS)}
                </strong>
                . Quando a chave Pix informada for do tipo CPF, ela deve
                obrigatoriamente pertencer ao{" "}
                <strong className="text-fg">mesmo CPF titular da conta</strong>.
              </p>
              <p>
                No programa <em>Indique e Ganhe</em>, cada usuário possui um
                código único de convite. Quando um convidado cria conta por esse
                link e conclui uma <strong className="text-fg">compra</strong>{" "}
                na plataforma, quem o indicou recebe comissão equivalente a{" "}
                <strong className="text-fg">{referralPct}%</strong> da taxa de
                serviço do Zayora daquela transação, sem qualquer custo extra
                para comprador ou vendedor.
              </p>
            </>
          ),
        },
        {
          heading: "Cancelamentos, reembolsos e mediação de disputas",
          body: (
            <p>
              Após o pagamento em custódia, o vendedor não pode cancelar
              unilateralmente a venda. As hipóteses de cancelamento pelo
              comprador, reembolso automático por atraso, abertura de disputa e
              eventos cancelados pelos organizadores seguem integralmente a{" "}
              <Link
                href="/reembolso"
                className="font-medium text-[color:var(--brand)] hover:underline"
              >
                Política de Reembolso e Mediação
              </Link>
              , que é parte integrante destes Termos.
            </p>
          ),
        },
        {
          heading: "Uso de Inteligência Artificial",
          body: (
            <p>
              O Zayora utiliza recursos de IA (e heurísticas determinísticas)
              para facilitar o preenchimento de anúncios por print, busca em
              linguagem natural, estimativa de preço de mercado, pontuação de
              risco e síntese de disputas. Toda informação gerada com apoio de
              IA é sinalizada com o selo <em>IA</em>, e decisões críticas
              (recusa/aprovação em moderação e julgamento de disputas) são
              sempre tomadas por pessoas.
            </p>
          ),
        },
        {
          heading: "Alterações, legislação aplicável e foro",
          body: (
            <p>
              Estes Termos podem ser atualizados periodicamente, com aviso na
              plataforma em caso de alterações relevantes. Aplica-se a
              legislação da República Federativa do Brasil, ficando assegurado
              ao usuário consumidor o foro de seu domicílio, nos termos do Art.
              101, I, do Código de Defesa do Consumidor.
            </p>
          ),
        },
      ]}
    />
  );
}
