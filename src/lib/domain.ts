/**
 * Vocabulário de domínio do Zayora.
 * SQLite não tem enums, então os estados vivem aqui como uniões tipadas + rótulos.
 */

/** Taxa da plataforma cobrada de cada parte (4% do vendedor e 4% do comprador). */
export const PLATFORM_FEE_RATE = 0.04;
export const SELLER_FEE_RATE = PLATFORM_FEE_RATE;
export const BUYER_FEE_RATE = PLATFORM_FEE_RATE;

/** Fatia da taxa repassada a quem indicou o comprador. */
export const REFERRAL_SHARE_RATE = 0.2;

/** Valor mínimo para solicitar saque via Pix na carteira (R$ 10,00). */
export const MIN_WITHDRAW_CENTS = 1000;

/** Taxas padrão de processamento Asaas repassadas ao comprador no checkout. */
export const PIX_GATEWAY_FEE_CENTS = 199;
export const CARD_GATEWAY_FIXED_CENTS = 49;
export const CARD_GATEWAY_RATE = 0.0299;

/** Prazo em horas para uma proposta sem resposta expirar. */
export const OFFER_EXPIRES_HOURS = 48;

export type Role = "USER" | "ADMIN";

export type EventCategory =
  | "FESTIVAL"
  | "SHOW"
  | "FESTA"
  | "TEATRO"
  | "ESPORTE"
  | "OUTROS";

export const EVENT_CATEGORIES: { value: EventCategory; label: string }[] = [
  { value: "FESTIVAL", label: "Festival" },
  { value: "SHOW", label: "Show" },
  { value: "FESTA", label: "Festa / Club" },
  { value: "TEATRO", label: "Teatro" },
  { value: "ESPORTE", label: "Esporte" },
  { value: "OUTROS", label: "Outros" },
];

export type TicketType =
  | "INTEIRA"
  | "MEIA"
  | "SOLIDARIA"
  | "VIP"
  | "CAMAROTE"
  | (string & {});

export const TICKET_TYPES: { value: string; label: string }[] = [
  { value: "INTEIRA", label: "Inteira" },
  { value: "MEIA", label: "Meia" },
  { value: "SOLIDARIA", label: "Solidária / Social" },
  { value: "VIP", label: "VIP" },
  { value: "CAMAROTE", label: "Camarote" },
];

export const DEFAULT_TICKET_CATEGORIES: { value: string; label: string }[] = [
  { value: "INTEIRA", label: "Inteira" },
  { value: "MEIA", label: "Meia" },
  { value: "SOLIDARIA", label: "Solidária / Social" },
];

export const DEFAULT_EVENT_SECTORS: readonly string[] = [
  "Pista",
  "Pista Premium",
  "VIP",
  "Camarote",
];

export function formatTicketCategory(value: string): string {
  return TICKET_TYPES.find((t) => t.value === value)?.label ?? value;
}

/** Lê uma lista JSON (setores ou categorias) salva no evento, com fallback padrão. */
export function parseEventStringList(
  raw: string | null | undefined,
  fallback: readonly string[],
): string[] {
  if (!raw) return [...fallback];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...fallback];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      const clean = String(item ?? "").trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
    }
    return out.length ? out : [...fallback];
  } catch {
    return [...fallback];
  }
}

/** Valida uma opção enviada contra a lista permitida no evento (case-insensitive). */
export function matchAllowedEventOption(
  input: string,
  allowed: readonly string[],
): string | null {
  const needle = input.trim().toLowerCase();
  if (!needle) return null;
  for (const option of allowed) {
    if (
      option.toLowerCase() === needle ||
      formatTicketCategory(option).toLowerCase() === needle
    ) {
      return option;
    }
  }
  return null;
}

export type DeliveryMethod = "TRANSFERENCIA" | "PDF" | "LOGIN";

export const DELIVERY_METHODS: {
  value: DeliveryMethod;
  label: string;
  hint: string;
}[] = [
  {
    value: "TRANSFERENCIA",
    label: "Transferência na plataforma oficial",
    hint: "Você transfere a titularidade do ingresso no site da bilheteria.",
  },
  {
    value: "PDF",
    label: "Envio de PDF / QR Code",
    hint: "Você envia o arquivo do ingresso pelo Zayora.",
  },
  {
    value: "LOGIN",
    label: "Compartilhamento de acesso",
    hint: "Você compartilha o login da conta onde o ingresso está.",
  },
];

export type ListingStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "SOLD"
  | "CANCELLED";

export const LISTING_STATUS_LABEL: Record<ListingStatus, string> = {
  PENDING: "Em análise",
  APPROVED: "Publicado",
  REJECTED: "Recusado",
  SOLD: "Vendido",
  CANCELLED: "Cancelado",
};

export type OrderStatus =
  | "AGUARDANDO_PAGAMENTO"
  | "EM_CUSTODIA"
  | "ENTREGUE"
  | "CONCLUIDO"
  | "EM_DISPUTA"
  | "CANCELADO"
  | "REEMBOLSADO";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  AGUARDANDO_PAGAMENTO: "Aguardando pagamento",
  EM_CUSTODIA: "Pago — em custódia",
  ENTREGUE: "Ingresso enviado",
  CONCLUIDO: "Concluído",
  EM_DISPUTA: "Em disputa",
  CANCELADO: "Cancelado",
  REEMBOLSADO: "Reembolsado",
};

export const ORDER_STATUS_HINT: Record<OrderStatus, string> = {
  AGUARDANDO_PAGAMENTO: "Finalize o pagamento para reservar o ingresso.",
  EM_CUSTODIA:
    "Seu dinheiro está retido pelo Zayora. O vendedor foi avisado e precisa enviar o ingresso.",
  ENTREGUE:
    "O vendedor enviou o ingresso. Confirme o recebimento para liberar o pagamento.",
  CONCLUIDO: "Pagamento liberado para o vendedor. Bom evento!",
  EM_DISPUTA: "Nossa equipe está analisando o caso com base nas evidências.",
  CANCELADO: "Este pedido foi cancelado.",
  REEMBOLSADO: "O valor foi devolvido ao comprador.",
};

/** Cor semântica usada nos badges de status. */
export const ORDER_STATUS_TONE: Record<
  OrderStatus,
  "neutral" | "info" | "warn" | "success" | "danger"
> = {
  AGUARDANDO_PAGAMENTO: "warn",
  EM_CUSTODIA: "info",
  ENTREGUE: "info",
  CONCLUIDO: "success",
  EM_DISPUTA: "danger",
  CANCELADO: "neutral",
  REEMBOLSADO: "neutral",
};

export type DisputeReason =
  | "NAO_RECEBI"
  | "INGRESSO_INVALIDO"
  | "DIVERGENTE"
  | "OUTRO";

export const DISPUTE_REASONS: { value: DisputeReason; label: string }[] = [
  { value: "NAO_RECEBI", label: "Não recebi o ingresso" },
  { value: "INGRESSO_INVALIDO", label: "O ingresso não funcionou na entrada" },
  { value: "DIVERGENTE", label: "O ingresso é diferente do anunciado" },
  { value: "OUTRO", label: "Outro motivo" },
];

export type DisputeStatus =
  | "ABERTA"
  | "EM_ANALISE"
  | "RESOLVIDA_COMPRADOR"
  | "RESOLVIDA_VENDEDOR"
  | "CANCELADA";

export const DISPUTE_STATUS_LABEL: Record<DisputeStatus, string> = {
  ABERTA: "Aberta",
  EM_ANALISE: "Em análise",
  RESOLVIDA_COMPRADOR: "Resolvida a favor do comprador",
  RESOLVIDA_VENDEDOR: "Resolvida a favor do vendedor",
  CANCELADA: "Cancelada",
};

export function calcSellerServiceFeeCents(subtotalCents: number): number {
  return Math.round(subtotalCents * SELLER_FEE_RATE);
}

export function calcBuyerServiceFeeCents(subtotalCents: number): number {
  return Math.round(subtotalCents * BUYER_FEE_RATE);
}

/**
 * Quebra do valor de um pedido:
 * - Vendedor paga 4% (`SELLER_FEE_RATE`) descontados do repasse líquido;
 * - Comprador paga 4% (`BUYER_FEE_RATE`) + tarifa do meio de pagamento (Pix/Cartão).
 * `feeCents` armazena a receita total da plataforma no pedido (vendedor + comprador).
 */
export function calcOrderAmounts(
  unitPriceCents: number,
  quantity: number,
  paymentFeeCents = 0,
  _absorbsBuyerFee = false,
) {
  void _absorbsBuyerFee;
  const subtotalCents = unitPriceCents * quantity;
  const sellerFeeCents = calcSellerServiceFeeCents(subtotalCents);
  const buyerFeeCents = calcBuyerServiceFeeCents(subtotalCents);
  const feeCents = sellerFeeCents + buyerFeeCents;
  return {
    subtotalCents,
    feeCents,
    paymentFeeCents,
    totalCents: subtotalCents + buyerFeeCents + paymentFeeCents,
    sellerPayoutCents: Math.max(0, subtotalCents - sellerFeeCents),
  };
}

/** Calcula a tarifa de processamento do gateway (Asaas) por método. */
export function calcPaymentFeeCents(
  subtotalCents: number,
  method: "PIX" | "CARTAO",
): number {
  if (method === "PIX") return PIX_GATEWAY_FEE_CENTS;
  return CARD_GATEWAY_FIXED_CENTS + Math.round(subtotalCents * CARD_GATEWAY_RATE);
}

/* ---------------------------------------------------------------------------
 * Prazos da custódia
 *
 * Sem prazo, um pedido fica preso para sempre: o vendedor some e o dinheiro do
 * comprador não volta; o comprador nunca confirma e o vendedor não recebe.
 * As três janelas abaixo fecham esses buracos.
 * ------------------------------------------------------------------------- */

/** Tempo que um ingresso fica reservado durante o checkout. */
export const CHECKOUT_RESERVATION_MINUTES = 15;

/** Pedido criado e não pago (sem reserva explícita) expira depois disso. */
export const UNPAID_ORDER_EXPIRES_HOURS = 24;

/** Janela mínima de entrega, mesmo em evento de última hora. */
export const MIN_DELIVERY_WINDOW_HOURS = 2;

/** Janela máxima de entrega para eventos distantes. */
export const MAX_DELIVERY_WINDOW_HOURS = 24;

/** O ingresso precisa chegar com folga antes do evento. */
export const DELIVERY_CUTOFF_BEFORE_EVENT_HOURS = 12;

/** Depois do evento, o silêncio do comprador vale como confirmação. */
export const AUTO_RELEASE_AFTER_EVENT_HOURS = 24;

/** Mesmo em entrega atrasada, o comprador tem esse tempo para reclamar. */
export const BUYER_REVIEW_WINDOW_HOURS = 48;

const minutes = (amount: number) => amount * 60 * 1000;
const hours = (amount: number) => amount * 60 * 60 * 1000;

/** Quando a reserva de checkout de um pedido `AGUARDANDO_PAGAMENTO` vence. */
export function checkoutReservationExpiresAt(createdAt: Date) {
  return new Date(createdAt.getTime() + minutes(CHECKOUT_RESERVATION_MINUTES));
}

/** Quando um pedido `AGUARDANDO_PAGAMENTO` é cancelado sozinho. */
export function unpaidOrderExpiresAt(
  createdAt: Date,
  reservedUntil?: Date | null,
) {
  if (reservedUntil) return reservedUntil;
  return new Date(createdAt.getTime() + hours(UNPAID_ORDER_EXPIRES_HOURS));
}

/** Valida que uma URL de arquivo/comprovante usa protocolo seguro ou rota interna. */
export function isSafeFileUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value) return false;
  if (value.startsWith("/api/arquivos/")) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Até quando o vendedor precisa registrar a entrega de um pedido em custódia.
 * Depois disso o comprador é reembolsado automaticamente.
 */
export function deliveryDeadlineAt(paidAt: Date, eventDate: Date) {
  const latest = Math.min(
    paidAt.getTime() + hours(MAX_DELIVERY_WINDOW_HOURS),
    eventDate.getTime() - hours(DELIVERY_CUTOFF_BEFORE_EVENT_HOURS),
  );
  return new Date(
    Math.max(paidAt.getTime() + hours(MIN_DELIVERY_WINDOW_HOURS), latest),
  );
}

/**
 * Quando o pagamento de um pedido `ENTREGUE` é liberado sem a confirmação do
 * comprador. Só depois do evento: é na portaria que o ingresso prova que vale.
 */
export function autoReleaseAt(deliveredAt: Date, eventDate: Date) {
  return new Date(
    Math.max(
      eventDate.getTime() + hours(AUTO_RELEASE_AFTER_EVENT_HOURS),
      deliveredAt.getTime() + hours(BUYER_REVIEW_WINDOW_HOURS),
    ),
  );
}

function parseJsonDates(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((d) => String(d)) : [];
  } catch {
    return [];
  }
}

/** Verifica se um anúncio atende aos filtros opcionais de um alerta de compra. */
export function matchesPriceAlert(
  alert: {
    sector?: string | null;
    ticketType?: string | null;
    deliveryMethod?: string | null;
    eventDates?: string | null;
    quantity?: number;
  },
  listing: {
    sector?: string | null;
    ticketType: string;
    deliveryMethod: string;
    eventDates?: string | null;
    quantity?: number;
  },
): boolean {
  if (alert.sector) {
    if (
      !listing.sector ||
      listing.sector.trim().toLowerCase() !== alert.sector.trim().toLowerCase()
    ) {
      return false;
    }
  }

  if (alert.ticketType) {
    if (
      listing.ticketType.trim().toUpperCase() !==
      alert.ticketType.trim().toUpperCase()
    ) {
      return false;
    }
  }

  if (alert.deliveryMethod && listing.deliveryMethod !== alert.deliveryMethod) {
    return false;
  }

  if (alert.quantity && listing.quantity && listing.quantity < alert.quantity) {
    return false;
  }

  const wantedDates = parseJsonDates(alert.eventDates);
  if (wantedDates.length > 0) {
    const listingDates = parseJsonDates(listing.eventDates);
    if (
      listingDates.length > 0 &&
      !wantedDates.some((d) => listingDates.includes(d))
    ) {
      return false;
    }
  }

  return true;
}
