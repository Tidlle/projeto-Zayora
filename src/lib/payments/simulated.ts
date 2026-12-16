import { randomUUID } from "node:crypto";
import type { PaymentProvider } from "./types";

/**
 * Provider simulado (padrão quando ASAAS_API_KEY não está definida).
 * Aprova cobranças e saques imediatamente para testes locais sem credenciais.
 */
export const simulatedPaymentProvider: PaymentProvider = {
  name: "SIMULADO",

  async createCharge() {
    return {
      ok: true,
      provider: "SIMULADO",
      status: "CONFIRMED",
      externalPaymentId: `sim_pay_${randomUUID()}`,
      pixQrCode: null,
      pixCopyPaste: null,
      paymentUrl: null,
    };
  },

  async createPixTransfer() {
    return {
      ok: true,
      provider: "SIMULADO",
      status: "PROCESSADO",
      externalTransferId: `sim_tx_${randomUUID()}`,
    };
  },

  async refundPayment() {
    return {
      ok: true,
      status: "REFUNDED",
    };
  },
};
