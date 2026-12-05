import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/ui/legal-page";

export const metadata: Metadata = {
  title: "Política de privacidade e LGPD",
  description:
    "Como o Zayora coleta, protege, compartilha e permite o controle dos seus dados pessoais nos termos da LGPD (Lei nº 13.709/2018).",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Política de privacidade e proteção de dados"
      currentPath="/privacidade"
      updatedAt="03 de dezembro de 2026"
      intro={
        <>
          Esta Política descreve, de forma clara e transparente, como o{" "}
          <strong className="text-fg">Zayora</strong> realiza o tratamento de
          dados pessoais na qualidade de <strong className="text-fg">Controlador</strong>,
          em estrita conformidade com a{" "}
          <strong className="text-fg">
            Lei Geral de Proteção de Dados Pessoais — LGPD (Lei nº 13.709/2018)
          </strong>{" "}
          e o Marco Civil da Internet (Lei nº 12.965/2014).
        </>
      }
      sections={[
        {
          heading: "Dados pessoais que coletamos",
          body: (
            <>
              <p>
                Coletamos apenas o mínimo necessário para viabilizar a
                intermediação segura com custódia (princípio da necessidade, Art.
                6º, III, da LGPD):
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-fg">Dados cadastrais:</strong> nome
                  completo, endereço de e-mail, senha criptografada (hash{" "}
                  <code>bcrypt</code>) e, caso utilize login social, identificador
                  da conta Google e foto de perfil.
                </li>
                <li>
                  <strong className="text-fg">
                    Dados de verificação e liquidação (KYC e Pix):
                  </strong>{" "}
                  CPF (validado e único por conta), número de telefone/WhatsApp,
                  chave Pix para recebimento de vendas e biografia opcional.
                </li>
                <li>
                  <strong className="text-fg">Dados transacionais:</strong>{" "}
                  anúncios criados, propostas, pedidos, método de pagamento,
                  comprovantes de compra, arquivos/ingressos entregues, mensagens
                  trocadas no chat interno do pedido e registros de saques.
                </li>
                <li>
                  <strong className="text-fg">
                    Dados de navegação e segurança:
                  </strong>{" "}
                  endereço IP (para prevenção a ataques de força bruta e
                  registro de acesso nos termos do Marco Civil), data e hora do
                  último acesso (<code>lastSeenAt</code>), alertas de preço e
                  comentários públicos em páginas de eventos.
                </li>
              </ul>
            </>
          ),
        },
        {
          heading: "Finalidades e bases legais do tratamento (Art. 7º da LGPD)",
          body: (
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-fg">
                  Execução de contrato (Art. 7º, V):
                </strong>{" "}
                criar sua conta, publicar anúncios, processar pagamentos em
                custódia, viabilizar o chat entre comprador e vendedor, mediar
                disputas e transferir valores via Pix.
              </li>
              <li>
                <strong className="text-fg">
                  Prevenção à fraude e segurança do titular (Art. 7º, IX e Art.
                  11, II, “g”):
                </strong>{" "}
                garantir unicidade de 1 conta por CPF, calcular pontuação de
                risco de anúncios, autenticar acessos a comprovantes privados e
                coibir golpes.
              </li>
              <li>
                <strong className="text-fg">
                  Cumprimento de obrigação legal ou regulatória (Art. 7º, II):
                </strong>{" "}
                guarda de registros de conexão/aplicação (Marco Civil da
                Internet) e histórico contábil, fiscal e consumerista de
                transações financeiras.
              </li>
              <li>
                <strong className="text-fg">Consentimento (Art. 7º, I):</strong>{" "}
                aplicado a cookies analíticos não essenciais, revogável a
                qualquer momento no botão <em>Preferências de cookies</em> do
                rodapé.
              </li>
            </ul>
          ),
        },
        {
          heading: "Minimização e exposição pública de dados",
          body: (
            <p>
              Por padrão (<em>Privacy by Design</em>), páginas públicas de
              eventos, comentários e perfis públicos (<code>/u/[id]</code>)
              exibem apenas seu <strong className="text-fg">primeiro nome e a inicial do sobrenome</strong>{" "}
              (ex.: <em>Marina C.</em>), status de verificação, tempo de conta e
              contadores agregados. Seu CPF, e-mail, telefone e chave Pix{" "}
              <strong className="text-fg">jamais são exibidos publicamente</strong>.
            </p>
          ),
        },
        {
          heading: "Compartilhamento com operadores e terceiros",
          body: (
            <>
              <p>
                <strong className="text-fg">Não vendemos nem alugamos seus dados pessoais.</strong>{" "}
                O compartilhamento ocorre estritamente com operadores essenciais
                à prestação do serviço, sob dever de confidencialidade e
                segurança:
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-fg">Gateway de Pagamentos (Asaas):</strong>{" "}
                  nome, CPF, e-mail, telefone e chave Pix exclusivamente para
                  emissão de cobranças Pix/Cartão e execução de saques (dados de
                  cartão são processados diretamente no ambiente certificado do
                  gateway e não ficam armazenados no Zayora).
                </li>
                <li>
                  <strong className="text-fg">Infraestrutura e Mensageria:</strong>{" "}
                  armazenamento criptografado de arquivos privados (Cloudflare
                  R2 / S3), disparo de e-mails transacionais (Resend) e avisos
                  operacionais via WhatsApp, quando habilitados.
                </li>
                <li>
                  <strong className="text-fg">Inteligência Artificial (Anthropic Claude):</strong>{" "}
                  quando ativa, processa apenas o recorte necessário (ex.: imagem
                  do print enviado voluntariamente pelo anunciante ou texto da
                  disputa) sem utilização dos dados para treinamento de modelos.
                </li>
                <li>
                  <strong className="text-fg">Autoridades públicas:</strong>{" "}
                  mediante requisição legal ou ordem judicial válida.
                </li>
              </ul>
              <p>
                Caso algum operador processe dados em servidores fora do Brasil,
                observamos as garantias de transferência internacional previstas
                no Art. 33 da LGPD.
              </p>
            </>
          ),
        },
        {
          id: "cookies",
          heading: "Política de cookies",
          body: (
            <>
              <p>Utilizamos cookies claros e objetivos:</p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-fg">
                    <code>zayora_session</code> (Essencial · 30 dias):
                  </strong>{" "}
                  cookie <code>httpOnly</code> assinado (JWT HS256) que mantém
                  sua sessão autenticada com segurança.
                </li>
                <li>
                  <strong className="text-fg">
                    <code>zayora_oauth_state</code> (Essencial · 10 min):
                  </strong>{" "}
                  cookie temporário <code>httpOnly</code> contra ataques CSRF no
                  login com Google.
                </li>
                <li>
                  <strong className="text-fg">
                    <code>zayora-theme</code> (Funcional · 1 ano):
                  </strong>{" "}
                  memoriza sua escolha entre tema claro e tema escuro sem
                  piscar a tela.
                </li>
                <li>
                  <strong className="text-fg">
                    <code>zayora_cookies</code> (Essencial · 1 ano):
                  </strong>{" "}
                  registra sua escolha no banner de consentimento (
                  <code>essential</code> ou <code>all</code>).
                </li>
              </ul>
              <p>
                Você pode revisar ou revogar sua escolha a qualquer instante
                clicando em <em>Preferências de cookies</em> no rodapé de
                qualquer página.
              </p>
            </>
          ),
        },
        {
          id: "retencao",
          heading: "Retenção e descarte de dados (Arts. 15 e 16 da LGPD)",
          body: (
            <>
              <p>
                Seus dados cadastrais permanecem ativos enquanto você mantiver
                conta no Zayora. Prints enviados apenas para preenchimento
                automático por IA não são gravados em disco.
              </p>
              <p>
                Ao solicitar a exclusão da conta, seus dados pessoais
                identificáveis são eliminados ou anonimizados imediatamente,
                ressalvada a retenção estritamente necessária de registros de
                transações financeiras, pedidos e logs de acesso pelos prazos
                legais aplicáveis (mínimo de 6 meses para registros de aplicação
                conforme Art. 15 do Marco Civil da Internet e até 5 anos para
                obrigações fiscais, contábeis e defesa em processos segundo o
                CDC e Código Civil, nos termos do Art. 16, I, da LGPD).
              </p>
            </>
          ),
        },
        {
          heading: "Segurança da informação",
          body: (
            <p>
              Adotamos medidas técnicas e administrativas aptas a proteger os
              dados pessoais de acessos não autorizados (Art. 46 da LGPD):
              senhas com hash <code>bcrypt</code>, tokens de redefinição em hash{" "}
              <code>SHA-256</code> de uso único, cookies <code>httpOnly</code> e{" "}
              <code>SameSite=Lax</code>, limitação de requisições (<em>rate limiting</em>)
              e armazenamento privado de ingressos e comprovantes acessível
              somente às partes autenticadas do pedido e à equipe de mediação.
            </p>
          ),
        },
        {
          id: "direitos",
          heading: "Seus direitos como titular (Art. 18 da LGPD) e autoatendimento",
          body: (
            <>
              <p>
                Você tem direito a confirmação da existência de tratamento,
                acesso, correção de dados incompletos ou desatualizados,
                anonimização/eliminação, portabilidade, informação sobre
                compartilhamentos e revogação do consentimento.
              </p>
              <p>
                <strong className="text-fg">Autoatendimento imediato:</strong>{" "}
                logado na sua conta, acesse{" "}
                <Link
                  href="/conta"
                  className="font-medium text-[color:var(--brand)] hover:underline"
                >
                  Configurações / Perfil
                </Link>{" "}
                para corrigir seus dados,{" "}
                <strong className="text-fg">
                  exportar uma cópia completa dos seus dados em formato JSON
                </strong>{" "}
                (portabilidade/acesso) ou{" "}
                <strong className="text-fg">excluir e anonimizar sua conta</strong>{" "}
                (desde que não existam pedidos em andamento ou saldo pendente de
                saque).
              </p>
            </>
          ),
        },
        {
          heading: "Encarregado pelo Tratamento de Dados (DPO)",
          body: (
            <p>
              Para dúvidas, solicitações formais previstas na LGPD ou
              reclamações sobre privacidade, entre em contato diretamente com
              nosso Encarregado de Proteção de Dados (Art. 41 da LGPD) pelo
              e-mail{" "}
              <strong className="text-fg">privacidade@zayora.com</strong>.
              Confirmamos o recebimento imediatamente e respondemos às
              requisições completas em até{" "}
              <strong className="text-fg">15 (quinze) dias</strong>, nos termos
              do Art. 19, II, da LGPD.
            </p>
          ),
        },
      ]}
    />
  );
}
