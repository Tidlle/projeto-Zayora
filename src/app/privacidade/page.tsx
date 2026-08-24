import type { Metadata } from "next";
import { LegalPage } from "@/components/ui/legal-page";

export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "Como o Zayora trata os dados pessoais dos usuários.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Política de privacidade"
      updatedAt="24 de agosto de 2026"
      intro="Documento de demonstração do projeto Zayora, escrito com base na LGPD. Deve ser revisado por profissionais antes de uso comercial."
      sections={[
        {
          heading: "Dados que coletamos",
          body: (
            <>
              <p>
                <strong className="text-fg">Cadastro:</strong> nome, e-mail, senha
                (armazenada apenas como hash), telefone e chave Pix quando você
                informa.
              </p>
              <p>
                <strong className="text-fg">Transações:</strong> anúncios,
                pedidos, mensagens de proposta, comprovantes anexados e histórico
                de entregas.
              </p>
              <p>
                <strong className="text-fg">Uso:</strong> alertas de preço,
                interesses de compra e comentários públicos em eventos.
              </p>
            </>
          ),
        },
        {
          heading: "Como usamos",
          body: (
            <p>
              Os dados são usados para operar a intermediação: publicar anúncios,
              processar pedidos, notificar as partes, mediar disputas e prevenir
              fraudes. Não vendemos seus dados.
            </p>
          ),
        },
        {
          heading: "Inteligência artificial",
          body: (
            <p>
              Quando você usa recursos de IA — leitura de print, busca em
              linguagem natural, estimativa de preço, resumo de disputa — o
              conteúdo enviado é processado apenas para gerar aquele resultado. Não
              usamos suas informações para treinar modelos.
            </p>
          ),
        },
        {
          heading: "Compartilhamento",
          body: (
            <p>
              Compradores e vendedores veem apenas o primeiro nome e a inicial do
              sobrenome da outra parte, além do histórico público de vendas.
              Dados completos só são compartilhados quando exigidos por lei ou
              necessários para a mediação de uma disputa.
            </p>
          ),
        },
        {
          heading: "Seus direitos",
          body: (
            <p>
              Você pode solicitar acesso, correção, portabilidade ou exclusão dos
              seus dados pelo canal de contato. Alguns registros de transação
              precisam ser mantidos por obrigação legal mesmo após a exclusão da
              conta.
            </p>
          ),
        },
        {
          heading: "Segurança",
          body: (
            <p>
              Senhas são armazenadas com hash bcrypt e a sessão usa cookie
              httpOnly assinado. O acesso aos dados de pedidos é restrito às
              partes envolvidas e à equipe de mediação.
            </p>
          ),
        },
      ]}
    />
  );
}
