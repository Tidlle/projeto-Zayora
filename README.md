# Zayora

Marketplace independente de compra e revenda de ingressos entre pessoas físicas com **pagamento em custódia (escrow)**: o comprador paga, o valor fica retido pela plataforma e o vendedor só recebe depois que a entrega do ingresso é confirmada (ou após a realização do evento).

- **Taxa da plataforma:** fixa em **4%**, cobrada exclusivamente do vendedor apenas em vendas concluídas (vendedor recebe **96%**).
- **Para o comprador:** **0%** de taxa de serviço do Zayora — incide somente a tarifa operacional do meio de pagamento escolhido no checkout (Pix R$ 1,99 ou Cartão R$ 0,49 + 2,99%).

## Stack

| Camada | Escolha |
| --- | --- |
| Framework | Next.js 16 (App Router, Server Actions, Turbopack) |
| Linguagem | TypeScript |
| Estilo | Tailwind CSS v4 + Design System próprio (tema escuro/claro sem flash) |
| Banco | SQLite em desenvolvimento (`better-sqlite3`) / PostgreSQL em produção (`@prisma/adapter-pg`) |
| Autenticação | Sessão própria (`bcrypt` + JWT `jose` em cookie `httpOnly`) + Google OAuth 2.0 + Recuperação de senha |
| Pagamentos e Saques | Camada plugável: modo simulado local (padrão) ou **Asaas** (Pix QR Code, Cartão e saques Pix via API) |
| Armazenamento | Privado fora de `public/`: disco local em dev ou **Cloudflare R2 / S3** em produção + **Cofre de Entrega Instantânea** (`AES-256-GCM`) |
| IA | Camada plugável: heurística determinística local (padrão) ou API da Claude |

## Como rodar localmente

```bash
npm install
cp .env.example .env          # defina AUTH_SECRET e CRON_SECRET
npx prisma migrate deploy     # aplica as migrations
npm run db:seed               # popula com dados de demonstração
npm run dev                   # http://localhost:3000
```

### Contas de demonstração (senha: `zayora123`)

| E-mail | Papel / Estado |
| --- | --- |
| `demo@zayora.com` | Compradora/vendedora verificada (possui pedido ativo em custódia `ZY-8PMR3T`) |
| `admin@zayora.com` | Administrador (moderação de anúncios e mediação de disputas) |
| `ana@exemplo.com`, `bruno@exemplo.com`, `carla@exemplo.com` | Vendedores verificados |
| `diego@exemplo.com` | Conta ainda não verificada (para testar o KYC instantâneo de CPF + WhatsApp em `/anunciar`) |

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm start` | Build e execução de produção |
| `npm run typecheck` | Gera tipos de rota e valida TypeScript (`tsc --noEmit`) |
| `npm run lint` | Executa o ESLint |
| `npm run db:seed` | Recria os dados de demonstração |
| `npm run db:use:postgres` / `npm run db:use:sqlite` | Alterna o provider do Prisma entre PostgreSQL e SQLite |
| `npm run pedidos:manutencao` | Executa localmente os prazos automáticos da custódia e propostas |
| `npm run check:encoding` | Verifica integridade de acentuação UTF-8 nos fontes |

## O fluxo da custódia, Cofre Automático e prazos automáticos

```
anúncio (KYC CPF+WhatsApp) → análise antifraude → compra (reserva 15m) → pagamento → CUSTÓDIA → entrega (manual ou automática via Cofre) → confirmação → liberação (96%)
                                                                                       └── disputa → mediação humana → reembolso ou liberação
```

- **Cofre de Entrega Instantânea (opcional nas bilheterias compatíveis):**
  - **Link oficial único (`TRANSFERENCIA`):** disponível em eventos da **Shotgun**, **Eventim (`EVENTIM.Pass`)** e **Guichê Web**. O vendedor pré-deposita os links oficiais (validados por domínio e criptografados com `AES-256-GCM`) ao criar o anúncio; assim que o pagamento confirma, o Zayora consome atomicamente a quantidade comprada e libera o resgate na hora para o comprador (`ENTREGUE`), sem depender de ação manual do vendedor.
  - **Arquivo oficial privado (`PDF`):** disponível em eventos da **Sympla** e **Blueticket** quando anunciados via envio de PDF/QR Code (individual ou pacote fechado).
  - **Demais bilheterias** (Ticketmaster/Quentro, Ingresse, Total Acesso, Zig.tickets, Uhuu, Ticket360, Bilheteria Digital e Futebol Card): operam no fluxo padrão de envio pelo vendedor após a confirmação do pagamento.

Estados do pedido (`src/lib/domain.ts`): `AGUARDANDO_PAGAMENTO`, `EM_CUSTODIA`, `ENTREGUE`, `CONCLUIDO`, `EM_DISPUTA`, `CANCELADO`, `REEMBOLSADO`.

### Prazos automáticos (`src/lib/order-maintenance.ts`)

| Situação | Prazo | O que acontece |
| --- | --- | --- |
| Compra direta não paga | 15 min após a abertura (30 min com cobrança Asaas gerada) | Cancelado e estoque devolvido ao anúncio |
| Proposta aceita e não paga | 24h após a criação do pedido | Cancelado |
| Proposta pendente sem resposta | 48h após o envio | Marcada como `EXPIRED` |
| Pago (`EM_CUSTODIA`), sem entrega | 24h após o pagamento, ou 12h antes do evento — o que vier primeiro (mínimo de 2h) | Comprador reembolsado e ingressos devolvidos ao anúncio |
| Entregue (`ENTREGUE`), sem confirmação | 24h após o evento, ou 48h após a entrega — o que vier depois | Pagamento liberado ao vendedor (e comissão de 20% da taxa paga a quem indicou o comprador) |

Pedidos em `EM_DISPUTA` ficam congelados até decisão humana no painel `/admin/disputas`. Na Vercel, o agendamento de hora em hora já está configurado em `vercel.json` (`/api/cron/pedidos` protegido por `CRON_SECRET`).

## Conformidade Jurídica e LGPD

- **Documentos integrados:** Termos de Serviço (`/termos`), Política de Privacidade (`/privacidade`) e Política de Reembolso (`/reembolso`).
- **Gestão de cookies:** banner com escolha granular (`essential` vs `all`) e reabertura permanente no rodapé (*Preferências de cookies*).
- **Direitos do titular (Art. 18 da LGPD):** autoatendimento em `/conta` para **exportação completa de dados em JSON** (`/api/conta/dados`) e **exclusão/anonimização de conta**, além de minimização de dados públicos (`publicName`) e arquivos privados autenticados (`/api/arquivos/...`).
