/** Contrato da camada de IA do Zayora — implementado por heurística e por Claude. */

export type ExtractedTicket = {
  eventTitle: string | null;
  eventDate: string | null; // ISO (yyyy-mm-dd)
  venue: string | null;
  city: string | null;
  ticketType: string | null;
  sector: string | null;
  quantity: number | null;
  priceCents: number | null;
  confidence: number; // 0-1
};

export type SearchIntent = {
  query: string | null;
  city: string | null;
  /** Sigla da UF, ex.: "SP". */
  state: string | null;
  category: string | null;
  maxPriceCents: number | null;
  from: string | null; // ISO
  to: string | null; // ISO
  explanation: string;
};

export type FairPrice = {
  fairPriceCents: number;
  minCents: number;
  maxCents: number;
  verdict: "abaixo" | "justo" | "acima";
  explanation: string;
};

export type RiskAssessment = {
  score: number; // 0-100, quanto maior mais suspeito
  level: "baixo" | "medio" | "alto";
  reasons: string[];
};

export type DisputeSummary = {
  summary: string;
  suggestedOutcome: "comprador" | "vendedor" | "indefinido";
  points: string[];
};

export type EventSummaryInput = {
  title: string;
  category: string;
  city: string;
  state: string;
  venue?: string | null;
  date: Date;
};

export interface AiProvider {
  readonly name: string;
  extractTicketFromImage(
    image: { base64: string; mediaType: string },
    knownEvents: { id: string; title: string; date: Date; city: string }[],
  ): Promise<ExtractedTicket>;
  parseSearch(query: string): Promise<SearchIntent>;
  estimateFairPrice(input: {
    eventTitle: string;
    ticketType: string;
    daysUntilEvent: number;
    marketPricesCents: number[];
    askingPriceCents: number;
  }): Promise<FairPrice>;
  assessListingRisk(input: {
    priceCents: number;
    originalPriceCents?: number | null;
    marketPricesCents: number[];
    sellerAccountAgeDays: number;
    sellerCompletedSales: number;
    hasProof: boolean;
    daysUntilEvent: number;
  }): Promise<RiskAssessment>;
  summarizeDispute(input: {
    reason: string;
    description: string;
    orderStatus: string;
    deliveryNote?: string | null;
  }): Promise<DisputeSummary>;
  describeEvent(input: EventSummaryInput): Promise<string>;
}
