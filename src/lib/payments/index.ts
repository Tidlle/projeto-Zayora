import "server-only";

import { createAsaasProvider } from "./asaas";
import { simulatedPaymentProvider } from "./simulated";
import type { PaymentProvider } from "./types";

let cached: PaymentProvider | null = null;

export function payments(): PaymentProvider {
  if (cached) return cached;
  const apiKey = process.env.ASAAS_API_KEY?.trim();
  cached = apiKey ? createAsaasProvider(apiKey) : simulatedPaymentProvider;
  return cached;
}

export const paymentsIsLive = () => Boolean(process.env.ASAAS_API_KEY?.trim());

export * from "./types";
