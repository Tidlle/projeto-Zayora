import Anthropic from "@anthropic-ai/sdk";
import { heuristicProvider } from "./heuristic";
import type {
  AiProvider,
  DisputeSummary,
  EventSummaryInput,
  ExtractedTicket,
  FairPrice,
  RiskAssessment,
  SearchIntent,
} from "./types";

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-4-8";

type JsonSchema = Record<string, unknown>;

function object(properties: JsonSchema, required: string[]): JsonSchema {
  return {
    type: "object",
    properties,
    required,
    additionalProperties: false,
  };
}

const nullableString = { type: ["string", "null"] };
const nullableNumber = { type: ["number", "null"] };

/**
 * Provider que usa a API da Claude. Cada método cai de volta na heurística se
 * a chamada falhar, para que a plataforma nunca quebre por causa da IA.
 */
export function createClaudeProvider(apiKey: string): AiProvider {
  const client = new Anthropic({ apiKey });

  async function ask<T>(
    system: string,
    content: Anthropic.ContentBlockParam[],
    schema: JsonSchema,
  ): Promise<T> {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 4000,
      system,
      messages: [{ role: "user", content }],
      output_config: { format: { type: "json_schema", schema } },
    });

    if (response.stop_reason === "refusal") {
      throw new Error("A IA recusou a solicitação.");
    }

    const text = response.content.find((block) => block.type === "text");
    if (!text || text.type !== "text") {
      throw new Error("Resposta da IA sem conteúdo de texto.");
    }
    return JSON.parse(text.text) as T;
  }

  return {
    name: "claude",

    async extractTicketFromImage(image, knownEvents): Promise<ExtractedTicket> {
      try {
        const catalog = knownEvents
          .slice(0, 60)
          .map(
            (event) =>
              `- ${event.title} | ${event.date.toISOString().slice(0, 10)} | ${event.city}`,
          )
          .join("\n");

        return await ask<ExtractedTicket>(
          [
            "Você extrai dados de prints de ingressos brasileiros para o marketplace Zayora.",
            "Responda apenas com os dados visíveis na imagem. Use null quando não tiver certeza.",
            "Valores monetários devem vir em centavos (R$ 120,00 => 12000).",
            "Se o evento aparecer no catálogo abaixo, use exatamente o título do catálogo.",
            catalog ? `Catálogo de eventos conhecidos:\n${catalog}` : "",
          ]
            .filter(Boolean)
            .join("\n"),
          [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: image.mediaType as "image/png",
                data: image.base64,
              },
            },
            {
              type: "text",
              text: "Extraia os dados deste ingresso ou anúncio de evento.",
            },
          ],
          object(
            {
              eventTitle: nullableString,
              eventDate: nullableString,
              venue: nullableString,
              city: nullableString,
              ticketType: nullableString,
              sector: nullableString,
              quantity: nullableNumber,
              priceCents: nullableNumber,
              confidence: { type: "number" },
            },
            [
              "eventTitle",
              "eventDate",
              "venue",
              "city",
              "ticketType",
              "sector",
              "quantity",
              "priceCents",
              "confidence",
            ],
          ),
        );
      } catch {
        return heuristicProvider.extractTicketFromImage(image, knownEvents);
      }
    },

    async parseSearch(query): Promise<SearchIntent> {
      try {
        return await ask<SearchIntent>(
          [
            "Você interpreta buscas em português para um marketplace de ingressos brasileiro.",
            `A data de hoje é ${new Date().toISOString().slice(0, 10)}.`,
            "Traduza a busca em filtros. Categorias válidas: FESTIVAL, SHOW, FESTA, TEATRO, ESPORTE, OUTROS.",
            "state é a sigla da UF (ex.: SP) e só deve vir quando a cidade não for identificada.",
            "maxPriceCents em centavos. from/to em ISO 8601. explanation em português, uma frase.",
          ].join("\n"),
          [{ type: "text", text: query }],
          object(
            {
              query: nullableString,
              city: nullableString,
              state: nullableString,
              category: nullableString,
              maxPriceCents: nullableNumber,
              from: nullableString,
              to: nullableString,
              explanation: { type: "string" },
            },
            [
              "query",
              "city",
              "state",
              "category",
              "maxPriceCents",
              "from",
              "to",
              "explanation",
            ],
          ),
        );
      } catch {
        return heuristicProvider.parseSearch(query);
      }
    },

    async estimateFairPrice(input): Promise<FairPrice> {
      try {
        return await ask<FairPrice>(
          [
            "Você avalia se o preço de revenda de um ingresso é justo.",
            "Considere a mediana do mercado do evento e a proximidade da data.",
            "verdict deve ser 'abaixo', 'justo' ou 'acima'. explanation em português, uma frase.",
          ].join("\n"),
          [{ type: "text", text: JSON.stringify(input) }],
          object(
            {
              fairPriceCents: { type: "number" },
              minCents: { type: "number" },
              maxCents: { type: "number" },
              verdict: { type: "string", enum: ["abaixo", "justo", "acima"] },
              explanation: { type: "string" },
            },
            [
              "fairPriceCents",
              "minCents",
              "maxCents",
              "verdict",
              "explanation",
            ],
          ),
        );
      } catch {
        return heuristicProvider.estimateFairPrice(input);
      }
    },

    async assessListingRisk(input): Promise<RiskAssessment> {
      try {
        return await ask<RiskAssessment>(
          [
            "Você analisa risco de fraude em anúncios de revenda de ingressos.",
            "score de 0 a 100 (maior = mais suspeito). level: 'baixo', 'medio' ou 'alto'.",
            "reasons: motivos curtos em português.",
          ].join("\n"),
          [{ type: "text", text: JSON.stringify(input) }],
          object(
            {
              score: { type: "number" },
              level: { type: "string", enum: ["baixo", "medio", "alto"] },
              reasons: { type: "array", items: { type: "string" } },
            },
            ["score", "level", "reasons"],
          ),
        );
      } catch {
        return heuristicProvider.assessListingRisk(input);
      }
    },

    async summarizeDispute(input): Promise<DisputeSummary> {
      try {
        return await ask<DisputeSummary>(
          [
            "Você resume disputas entre comprador e vendedor de ingressos para a equipe de mediação.",
            "Seja imparcial. suggestedOutcome: 'comprador', 'vendedor' ou 'indefinido'.",
            "A decisão final é sempre humana — sua sugestão é apenas um apoio.",
          ].join("\n"),
          [{ type: "text", text: JSON.stringify(input) }],
          object(
            {
              summary: { type: "string" },
              suggestedOutcome: {
                type: "string",
                enum: ["comprador", "vendedor", "indefinido"],
              },
              points: { type: "array", items: { type: "string" } },
            },
            ["summary", "suggestedOutcome", "points"],
          ),
        );
      } catch {
        return heuristicProvider.summarizeDispute(input);
      }
    },

    async describeEvent(input: EventSummaryInput): Promise<string> {
      try {
        const result = await ask<{ description: string }>(
          "Escreva uma descrição curta (2 frases, português do Brasil) para a página de um evento no marketplace Zayora.",
          [{ type: "text", text: JSON.stringify(input) }],
          object({ description: { type: "string" } }, ["description"]),
        );
        return result.description;
      } catch {
        return heuristicProvider.describeEvent(input);
      }
    },
  };
}
