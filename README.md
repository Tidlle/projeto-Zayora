# Zayora

Marketplace de compra e revenda de ingressos com **pagamento em custódia**: o comprador paga, o valor fica retido pela plataforma e o vendedor só recebe depois que a entrega é confirmada. Taxa fixa de **3%**, cobrada do vendedor apenas em vendas concluídas.

Projeto de demonstração — nenhum pagamento real é processado.

## Stack

| Camada | Escolha |
| --- | --- |
| Framework | Next.js 16 (App Router, Server Actions, Turbopack) |
| Linguagem | TypeScript |
| Estilo | Tailwind CSS v4 + tokens próprios (tema claro/escuro) |
| Banco | SQLite via Prisma 7 (driver adapter `better-sqlite3`) |
| Autenticação | Sessão própria: bcrypt + JWT (`jose`) em cookie httpOnly |
| IA | Camada plugável: heurística local (padrão) ou API da Claude |

## Como rodar

```bash
npm install
cp .env.example .env          # e defina um AUTH_SECRET longo
npx prisma migrate dev        # cria o banco
npm run db:seed               # popula com dados de demonstração
npm run dev                   # http://localhost:3000
```

### Contas de demonstração

Todas usam a senha `zayora123`:

| E-mail | Papel |
| --- | --- |
| `demo@zayora.com` | comprador e vendedor (conta principal para testar) |
| `admin@zayora.com` | administrador (moderação e disputas) |
| `ana@exemplo.com`, `bruno@exemplo.com` | vendedores |

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` / `npm start` | build e execução de produção |
| `npm run typecheck` | gera os tipos de rota e roda o `tsc` |
| `npm run db:seed` | recria os dados de demonstração |
| `npm run db:reset` | apaga o banco e reaplica as migrations |
| `npm run db:studio` | Prisma Studio |
| `npm run covers` | regenera as capas SVG dos eventos |

## O fluxo da custódia

```
anúncio → moderação → compra → pagamento → CUSTÓDIA → entrega → confirmação → liberação
                                                 └── disputa → mediação → reembolso ou liberação
```

Estados do pedido: `AGUARDANDO_PAGAMENTO`, `EM_CUSTODIA`, `ENTREGUE`, `CONCLUIDO`, `EM_DISPUTA`, `CANCELADO`, `REEMBOLSADO` (ver `src/lib/domain.ts`).

O comprador paga exatamente o preço anunciado; a taxa de 3% sai do repasse ao vendedor. Quem indicou o comprador recebe 20% dessa taxa como comissão quando o pedido é concluído.

## Camada de IA

`src/lib/ai/` define um contrato (`AiProvider`) com duas implementações:

- **`heuristic.ts`** — padrão. Regras determinísticas sobre os próprios dados da plataforma. Funciona offline, sem chave de API.
- **`claude.ts`** — usa `@anthropic-ai/sdk` com saída estruturada (JSON Schema). Ativado ao definir `ANTHROPIC_API_KEY` no `.env`. Cada método cai de volta na heurística se a chamada falhar.

Casos de uso: leitura de print do ingresso (visão), busca em linguagem natural, estimativa de preço justo, análise de risco do anúncio, resumo de disputa e descrição de eventos novos.

Toda informação gerada por IA aparece com o selo `AiBadge`, e decisões críticas (aprovar anúncio, resolver disputa) continuam humanas.

## Estrutura

```
prisma/schema.prisma        modelo de dados
prisma/seed.ts              dados de demonstração
src/lib/domain.ts           estados, rótulos e regra da taxa
src/lib/auth.ts             sessão, hash de senha, guardas
src/lib/ai/                 camada de IA plugável
src/app/(auth)/             login e cadastro
src/app/eventos/            listagem, busca e página do evento
src/app/anunciar/           criação de anúncio e alerta de compra
src/app/pedidos/[code]/     pedido e ciclo da custódia
src/app/conta/              compras, anúncios, carteira, notificações, perfil
src/app/admin/              moderação de anúncios e disputas
```

## Limitações conhecidas

- **Pagamentos são simulados.** Integrar um gateway real (Mercado Pago, Stripe, Asaas) é o próximo passo natural — a máquina de estados do pedido já está pronta para receber webhooks.
- **Uploads vão para `public/uploads`.** Em produção, trocar por um bucket (S3/R2).
- **SQLite** serve bem ao desenvolvimento; para produção, mudar o `provider` do datasource para Postgres.
- `npm audit` aponta um aviso em `deepmerge-ts`, dependência transitiva do **CLI** do Prisma (ferramenta de build, não código de runtime). Corrigir exige voltar ao Prisma 6.
