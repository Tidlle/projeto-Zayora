import type {
  AiProvider,
  DisputeSummary,
  EventSummaryInput,
  ExtractedTicket,
  FairPrice,
  RiskAssessment,
  SearchIntent,
} from "./types";

const CITIES = [
  "São Paulo",
  "Rio de Janeiro",
  "Belo Horizonte",
  "Curitiba",
  "Porto Alegre",
  "Salvador",
  "Recife",
  "Brasília",
  "Florianópolis",
  "Valinhos",
  "Guarujá",
  "Paulínia",
  "Campinas",
];

/** Siglas e nomes de estado mais usados nas buscas. */
const STATES: Record<string, string[]> = {
  SP: ["sp", "sao paulo", "são paulo"],
  RJ: ["rj", "rio de janeiro"],
  MG: ["mg", "minas gerais"],
  PR: ["pr", "parana", "paraná"],
  RS: ["rs", "rio grande do sul"],
  SC: ["sc", "santa catarina"],
  BA: ["ba", "bahia"],
  PE: ["pe", "pernambuco"],
  CE: ["ce", "ceara", "ceará"],
  DF: ["df", "distrito federal", "brasilia", "brasília"],
};

const CATEGORY_HINTS: Record<string, string[]> = {
  FESTIVAL: ["festival", "lollapalooza", "rock in rio", "tomorrowland"],
  SHOW: ["show", "turnê", "turne", "acústico", "acustico", "ao vivo"],
  FESTA: ["festa", "rave", "club", "techno", "house", "balada", "open bar"],
  TEATRO: ["teatro", "peça", "peca", "musical", "stand up", "standup"],
  ESPORTE: ["jogo", "final", "clássico", "classico", "ufc", "corrida"],
};

function median(values: number[]) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/**
 * Provider offline. Não chama nenhuma API: usa regras sobre os próprios dados
 * da plataforma. É o padrão do projeto para que tudo funcione sem chave.
 */
export const heuristicProvider: AiProvider = {
  name: "heuristico",

  async extractTicketFromImage(_image, knownEvents): Promise<ExtractedTicket> {
    // Sem modelo de visão não há OCR: devolvemos o evento mais próximo como
    // palpite fraco, e a UI pede confirmação manual.
    const next = [...knownEvents].sort(
      (a, b) => a.date.getTime() - b.date.getTime(),
    )[0];
    return {
      eventTitle: next?.title ?? null,
      eventDate: next ? next.date.toISOString().slice(0, 10) : null,
      venue: null,
      city: next?.city ?? null,
      ticketType: null,
      sector: null,
      quantity: 1,
      priceCents: null,
      confidence: next ? 0.15 : 0,
    };
  },

  async parseSearch(query: string): Promise<SearchIntent> {
    const text = normalize(query);
    const parts: string[] = [];

    const city =
      CITIES.find((candidate) => text.includes(normalize(candidate))) ?? null;
    if (city) parts.push(`cidade ${city}`);

    // A UF só entra quando a cidade não foi identificada — senão o filtro fica
    // redundante e mais restritivo do que o usuário pediu.
    const words = text.split(/\s+/);
    const state = city
      ? null
      : (Object.entries(STATES).find(([, aliases]) =>
          aliases.some((alias) =>
            alias.includes(" ") ? text.includes(alias) : words.includes(alias),
          ),
        )?.[0] ?? null);
    if (state) parts.push(`estado ${state}`);

    let category: string | null = null;
    let categoryHint: string | null = null;
    for (const [key, hints] of Object.entries(CATEGORY_HINTS)) {
      const hit = hints.find((hint) => text.includes(normalize(hint)));
      if (hit) {
        category = key;
        categoryHint = normalize(hit);
        break;
      }
    }
    if (category) parts.push(`categoria ${category.toLowerCase()}`);

    const priceMatch = text.match(/(?:ate|até|abaixo de|max(?:imo)?)\s*r?\$?\s*(\d+)/);
    const maxPriceCents = priceMatch ? Number(priceMatch[1]) * 100 : null;
    if (maxPriceCents) parts.push(`até R$ ${priceMatch![1]}`);

    const now = new Date();
    let from: Date | null = null;
    let to: Date | null = null;
    if (/(esse|este) (fds|fim de semana|final de semana)/.test(text)) {
      const day = now.getDay();
      const untilFriday = (5 - day + 7) % 7;
      from = new Date(now);
      from.setDate(now.getDate() + untilFriday);
      to = new Date(from);
      to.setDate(from.getDate() + 2);
      parts.push("neste fim de semana");
    } else if (/(essa|esta) semana/.test(text)) {
      from = now;
      to = new Date(now);
      to.setDate(now.getDate() + 7);
      parts.push("nos próximos 7 dias");
    } else if (/(esse|este) mes|(esse|este) mês/.test(text)) {
      from = now;
      to = new Date(now);
      to.setMonth(now.getMonth() + 1);
      parts.push("neste mês");
    }

    // Sobra do texto vira busca textual — sem as palavras já consumidas pelos
    // filtros, senão a busca por título nunca encontraria nada.
    const stopwords = [
      "em",
      "no",
      "na",
      "nesse",
      "neste",
      "essa",
      "esse",
      "fds",
      "fim",
      "de",
      "semana",
      "ate",
      "até",
      "reais",
      "ingresso",
      "ingressos",
      "quero",
      "por",
    ];
    const leftover = (categoryHint ? text.replaceAll(categoryHint, " ") : text)
      .replace(/r?\$\s*\d+/g, " ")
      .replace(/\d+/g, " ")
      .split(/\s+/)
      .filter(
        (word) =>
          word.length > 2 &&
          !stopwords.includes(word) &&
          !(city && normalize(city).includes(word)) &&
          !(state && STATES[state].includes(word)),
      )
      .join(" ")
      .trim();

    return {
      query: leftover || null,
      city,
      state,
      category,
      maxPriceCents,
      from: from?.toISOString() ?? null,
      to: to?.toISOString() ?? null,
      explanation: parts.length
        ? `Busca interpretada: ${parts.join(", ")}.`
        : "Busca por texto livre.",
    };
  },

  async estimateFairPrice({
    marketPricesCents,
    askingPriceCents,
    daysUntilEvent,
  }): Promise<FairPrice> {
    const base = median(marketPricesCents) || askingPriceCents;
    // Quanto mais perto do evento, mais a referência cai: sobra menos tempo
    // para o vendedor achar comprador.
    const urgencyFactor = daysUntilEvent <= 3 ? 0.92 : daysUntilEvent <= 10 ? 0.97 : 1;
    const fairPriceCents = Math.round(base * urgencyFactor);
    const minCents = Math.round(fairPriceCents * 0.85);
    const maxCents = Math.round(fairPriceCents * 1.15);

    const verdict =
      askingPriceCents < minCents
        ? "abaixo"
        : askingPriceCents > maxCents
          ? "acima"
          : "justo";

    const explanations: Record<typeof verdict, string> = {
      abaixo: `Está ${Math.round((1 - askingPriceCents / fairPriceCents) * 100)}% abaixo da mediana do evento — boa oportunidade, mas confira a reputação do vendedor.`,
      justo: "Está dentro da faixa praticada para este evento.",
      acima: `Está ${Math.round((askingPriceCents / fairPriceCents - 1) * 100)}% acima da mediana do evento.`,
    };

    return {
      fairPriceCents,
      minCents,
      maxCents,
      verdict,
      explanation: marketPricesCents.length
        ? explanations[verdict]
        : "Ainda não há anúncios suficientes para comparar. Estimativa baseada no próprio preço.",
    };
  },

  async assessListingRisk({
    priceCents,
    originalPriceCents,
    marketPricesCents,
    sellerAccountAgeDays,
    sellerCompletedSales,
    hasProof,
    daysUntilEvent,
  }): Promise<RiskAssessment> {
    let score = 0;
    const reasons: string[] = [];

    if (originalPriceCents && originalPriceCents > 0) {
      if (priceCents >= originalPriceCents * 2.5) {
        score += 60;
        reasons.push("Preço muito acima do valor original informado");
      } else if (priceCents > originalPriceCents * 1.5) {
        score += 30;
        reasons.push("Preço acima do valor original informado");
      }
    }

    const market = median(marketPricesCents);
    if (market && priceCents < market * 0.5) {
      score += 35;
      reasons.push("Preço muito abaixo do mercado do evento");
    } else if (market && priceCents > market * 2) {
      score += 35;
      reasons.push("Preço muito acima do mercado do evento");
    }
    if (!hasProof) {
      score += 25;
      reasons.push("Anúncio sem comprovante de compra anexado");
    }
    if (sellerAccountAgeDays < 3) {
      score += 20;
      reasons.push("Conta do vendedor criada há menos de 3 dias");
    }
    if (sellerCompletedSales === 0) {
      score += 10;
      reasons.push("Vendedor ainda não concluiu nenhuma venda");
    }
    if (daysUntilEvent <= 1) {
      score += 10;
      reasons.push("Evento em menos de 24h — prazo curto para entrega");
    }

    score = Math.min(100, score);
    if (!reasons.length) reasons.push("Nenhum sinal de risco identificado");

    return {
      score,
      level: score >= 60 ? "alto" : score >= 30 ? "medio" : "baixo",
      reasons,
    };
  },

  async summarizeDispute({
    reason,
    description,
    orderStatus,
    deliveryNote,
  }): Promise<DisputeSummary> {
    const points = [
      `Motivo alegado: ${reason}`,
      `Status do pedido no momento da abertura: ${orderStatus}`,
      deliveryNote
        ? `Vendedor registrou entrega: "${deliveryNote.slice(0, 140)}"`
        : "Vendedor não registrou comprovante de entrega",
    ];

    const suggestedOutcome =
      reason === "NAO_RECEBI" && !deliveryNote
        ? "comprador"
        : deliveryNote && reason === "OUTRO"
          ? "vendedor"
          : "indefinido";

    return {
      summary: `${description.slice(0, 220)}${description.length > 220 ? "…" : ""}`,
      suggestedOutcome,
      points,
    };
  },

  async describeEvent({
    title,
    category,
    city,
    state,
    venue,
  }: EventSummaryInput): Promise<string> {
    const where = venue ? `${venue}, ${city}/${state}` : `${city}/${state}`;
    const kind =
      category === "FESTIVAL"
        ? "festival"
        : category === "FESTA"
          ? "festa"
          : category === "TEATRO"
            ? "espetáculo"
            : category === "ESPORTE"
              ? "evento esportivo"
              : "show";
    return `${title} é um ${kind} em ${where}. Compre e venda ingressos com pagamento retido em custódia até a confirmação da entrega.`;
  },
};
