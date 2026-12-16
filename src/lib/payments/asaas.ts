import { isValidCPF, onlyDigits } from "@/lib/validation";
import type {
  ChargeInput,
  ChargeResult,
  PaymentProvider,
  PixTransferInput,
  PixTransferResult,
} from "./types";

function baseUrl() {
  return process.env.ASAAS_ENVIRONMENT === "production"
    ? "https://api.asaas.com/v3"
    : "https://sandbox.asaas.com/api/v3";
}

function detectPixKeyType(
  pixKey: string,
): "CPF" | "EMAIL" | "PHONE" | "EVP" {
  const trimmed = pixKey.trim();
  if (trimmed.includes("@")) return "EMAIL";
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
    return "EVP";
  }
  const digits = onlyDigits(trimmed);
  if (digits.length === 11 && isValidCPF(digits) && !trimmed.startsWith("+")) {
    return "CPF";
  }
  return "PHONE";
}

export function createAsaasProvider(apiKey: string): PaymentProvider {
  async function request<T>(
    path: string,
    init?: RequestInit,
  ): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
    try {
      const response = await fetch(`${baseUrl()}${path}`, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          access_token: apiKey,
          "User-Agent": "Zayora-Marketplace/1.0",
          ...(init?.headers ?? {}),
        },
      });

      const body = (await response.json().catch(() => ({}))) as {
        errors?: { description?: string }[];
      } & T;

      if (!response.ok) {
        const message =
          body?.errors?.[0]?.description ??
          `Erro na comunicação com o Asaas (HTTP ${response.status}).`;
        return { ok: false, error: message };
      }

      return { ok: true, data: body };
    } catch {
      return {
        ok: false,
        error: "Não foi possível conectar ao gateway de pagamentos Asaas.",
      };
    }
  }

  async function ensureCustomer(buyer: ChargeInput["buyer"]) {
    const cpf = buyer.document ? onlyDigits(buyer.document) : "";
    if (!cpf || !isValidCPF(cpf)) {
      return {
        ok: false as const,
        error:
          "Para pagar via Asaas, preencha seu CPF na aba Perfil da sua conta.",
      };
    }

    const search = await request<{ data?: { id: string }[] }>(
      `/customers?cpfCnpj=${cpf}`,
    );
    if (search.ok && search.data.data?.[0]?.id) {
      return { ok: true as const, id: search.data.data[0].id };
    }

    const created = await request<{ id: string }>("/customers", {
      method: "POST",
      body: JSON.stringify({
        name: buyer.name,
        email: buyer.email,
        cpfCnpj: cpf,
        mobilePhone: buyer.phone ? onlyDigits(buyer.phone) : undefined,
      }),
    });

    if (!created.ok) return created;
    return { ok: true as const, id: created.data.id };
  }

  return {
    name: "ASAAS",

    async createCharge(input: ChargeInput): Promise<ChargeResult> {
      const customer = await ensureCustomer(input.buyer);
      if (!customer.ok) return customer;

      const due = new Date(Date.now() + 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);

      const billingType = input.method === "PIX" ? "PIX" : "CREDIT_CARD";
      const created = await request<{
        id: string;
        status: string;
        invoiceUrl?: string;
      }>("/payments", {
        method: "POST",
        body: JSON.stringify({
          customer: customer.id,
          billingType,
          value: Number((input.totalCents / 100).toFixed(2)),
          dueDate: due,
          description: input.description,
          externalReference: input.orderCode,
        }),
      });

      if (!created.ok) return created;

      let pixQrCode: string | null = null;
      let pixCopyPaste: string | null = null;

      if (input.method === "PIX") {
        const qr = await request<{ encodedImage?: string; payload?: string }>(
          `/payments/${created.data.id}/pixQrCode`,
        );
        if (qr.ok) {
          pixQrCode = qr.data.encodedImage
            ? `data:image/png;base64,${qr.data.encodedImage}`
            : null;
          pixCopyPaste = qr.data.payload ?? null;
        }
      }

      const confirmed =
        created.data.status === "RECEIVED" ||
        created.data.status === "CONFIRMED";

      return {
        ok: true,
        provider: "ASAAS",
        status: confirmed ? "CONFIRMED" : "PENDING",
        externalPaymentId: created.data.id,
        pixQrCode,
        pixCopyPaste,
        paymentUrl: created.data.invoiceUrl ?? null,
      };
    },

    async createPixTransfer(
      input: PixTransferInput,
    ): Promise<PixTransferResult> {
      const keyType = detectPixKeyType(input.pixKey);
      const formattedKey =
        keyType === "CPF" || keyType === "PHONE"
          ? onlyDigits(input.pixKey)
          : input.pixKey.trim();

      const transfer = await request<{ id: string; status?: string }>(
        "/transfers",
        {
          method: "POST",
          body: JSON.stringify({
            value: Number((input.amountCents / 100).toFixed(2)),
            pixAddressKey: formattedKey,
            pixAddressKeyType: keyType,
            description: input.description,
          }),
        },
      );

      if (!transfer.ok) return transfer;

      return {
        ok: true,
        provider: "ASAAS",
        status: transfer.data.status === "DONE" ? "PROCESSADO" : "PENDENTE",
        externalTransferId: transfer.data.id,
      };
    },

    async refundPayment(externalPaymentId: string, description?: string) {
      const refunded = await request<{ status?: string }>(
        `/payments/${encodeURIComponent(externalPaymentId)}/refund`,
        {
          method: "POST",
          body: JSON.stringify(description ? { description } : {}),
        },
      );
      if (!refunded.ok) return refunded;
      return {
        ok: true,
        status: refunded.data.status ?? "REFUNDED",
      };
    },
  };
}
