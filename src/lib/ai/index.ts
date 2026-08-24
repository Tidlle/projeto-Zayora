import "server-only";

import { heuristicProvider } from "./heuristic";
import { createClaudeProvider } from "./claude";
import type { AiProvider } from "./types";

let cached: AiProvider | null = null;

/**
 * Provider ativo. Sem ANTHROPIC_API_KEY o Zayora roda 100% offline com a
 * heurística — nenhuma funcionalidade some, só fica menos esperta.
 */
export function ai(): AiProvider {
  if (cached) return cached;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  cached = apiKey ? createClaudeProvider(apiKey) : heuristicProvider;
  return cached;
}

export const aiIsLive = () => Boolean(process.env.ANTHROPIC_API_KEY);

export * from "./types";
