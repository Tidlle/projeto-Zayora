export type PaymentMethod = "PIX" | "CARTAO";

export type ChargeInput = {
  orderCode: string;
  description: string;
  totalCents: number;
  method: PaymentMethod;
  buyer: {
    name: string;
    email: string;
    document?: string | null;
    phone?: string | null;
  };
};

export type ChargeResult =
  | {
      ok: true;
      provider: "SIMULADO" | "ASAAS";
      status: "CONFIRMED" | "PENDING";
      externalPaymentId: string;
      pixQrCode?: string | null;
      pixCopyPaste?: string | null;
      paymentUrl?: string | null;
    }
  | { ok: false; error: string };

export type PixTransferInput = {
  amountCents: number;
  pixKey: string;
  userCpfDigits?: string | null;
  description: string;
};

export type PixTransferResult =
  | {
      ok: true;
      provider: "SIMULADO" | "ASAAS";
      status: "PROCESSADO" | "PENDENTE";
      externalTransferId: string;
    }
  | { ok: false; error: string };

export type RefundPaymentResult =
  | { ok: true; status: string }
  | { ok: false; error: string };

export interface PaymentProvider {
  readonly name: "SIMULADO" | "ASAAS";
  createCharge(input: ChargeInput): Promise<ChargeResult>;
  createPixTransfer(input: PixTransferInput): Promise<PixTransferResult>;
  refundPayment(
    externalPaymentId: string,
    description?: string,
  ): Promise<RefundPaymentResult>;
}
