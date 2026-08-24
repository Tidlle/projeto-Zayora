"use client";

import { useActionState, useState } from "react";
import { CreditCard, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/primitives";
import { DISPUTE_REASONS } from "@/lib/domain";
import { cn } from "@/lib/utils";
import {
  cancelOrder,
  confirmReceipt,
  markDelivered,
  openDispute,
  payOrder,
  type ActionState,
} from "../actions";

function Feedback({ state }: { state: ActionState }) {
  if (!state) return null;
  return (
    <p
      className={cn(
        "rounded-xl px-3 py-2.5 text-sm",
        state.error
          ? "border border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] text-[color:var(--danger)]"
          : "border border-[color-mix(in_srgb,var(--success)_35%,transparent)] bg-[color-mix(in_srgb,var(--success)_12%,transparent)] text-[color:var(--success)]",
      )}
    >
      {state.error ?? state.success}
    </p>
  );
}

export function PaymentPanel({
  orderId,
  total,
}: {
  orderId: string;
  total: string;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    payOrder,
    undefined,
  );
  const [method, setMethod] = useState<"PIX" | "CARTAO">("PIX");

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="method" value={method} />

      <div className="grid grid-cols-2 gap-3">
        {(
          [
            { key: "PIX" as const, icon: QrCode, label: "Pix", hint: "Aprovação imediata" },
            {
              key: "CARTAO" as const,
              icon: CreditCard,
              label: "Cartão",
              hint: "Em até 12x",
            },
          ]
        ).map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => setMethod(option.key)}
            aria-pressed={method === option.key}
            className={cn(
              "rounded-xl border p-3.5 text-left transition",
              method === option.key
                ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_10%,transparent)]"
                : "border-border hover:border-border-strong",
            )}
          >
            <option.icon
              className={cn(
                "mb-1.5 h-4.5 w-4.5",
                method === option.key
                  ? "text-[color:var(--brand)]"
                  : "text-fg-subtle",
              )}
              aria-hidden
            />
            <span className="block text-sm font-medium text-fg">
              {option.label}
            </span>
            <span className="block text-xs text-fg-subtle">{option.hint}</span>
          </button>
        ))}
      </div>

      <p className="rounded-xl border border-dashed border-border px-3 py-2.5 text-xs text-fg-subtle">
        Ambiente de demonstração: nenhum pagamento real é processado. Ao
        confirmar, o pedido segue para custódia como se tivesse sido pago.
      </p>

      <Feedback state={state} />

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Processando..." : `Pagar ${total}`}
      </Button>
    </form>
  );
}

export function DeliveryPanel({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    markDelivered,
    undefined,
  );

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="orderId" value={orderId} />
      <Textarea
        name="note"
        rows={3}
        required
        placeholder="Descreva como você entregou o ingresso. Ex.: transferi a titularidade no app da bilheteria para o e-mail do comprador."
        aria-label="Como você entregou o ingresso"
      />
      <Input
        name="fileUrl"
        placeholder="Link do ingresso ou do comprovante (opcional)"
        aria-label="Link do ingresso"
      />
      <Feedback state={state} />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Registrando..." : "Registrar entrega"}
      </Button>
    </form>
  );
}

export function ConfirmPanel({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    confirmReceipt,
    undefined,
  );

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="orderId" value={orderId} />
      <Feedback state={state} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Confirmando..." : "Confirmar recebimento e liberar pagamento"}
      </Button>
      <p className="text-center text-xs text-fg-subtle">
        Só confirme depois de checar que o ingresso está no seu nome ou em mãos.
      </p>
    </form>
  );
}

export function CancelButton({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    cancelOrder,
    undefined,
  );

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="orderId" value={orderId} />
      <Feedback state={state} />
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        className="w-full"
        disabled={pending}
      >
        {pending ? "Cancelando..." : "Cancelar pedido"}
      </Button>
    </form>
  );
}

export function DisputePanel({ orderId }: { orderId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(
    openDispute,
    undefined,
  );

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded-pill py-2 text-sm text-fg-subtle transition hover:text-[color:var(--danger)]"
      >
        Tive um problema com este pedido
      </button>
    );
  }

  return (
    <form action={action} className="space-y-3 rounded-xl bg-bg p-4">
      <input type="hidden" name="orderId" value={orderId} />
      <p className="text-sm font-medium text-fg">Abrir disputa</p>
      <Select name="reason" defaultValue="NAO_RECEBI" aria-label="Motivo">
        {DISPUTE_REASONS.map((reason) => (
          <option key={reason.value} value={reason.value}>
            {reason.label}
          </option>
        ))}
      </Select>
      <Textarea
        name="description"
        rows={4}
        required
        minLength={20}
        placeholder="Explique o que aconteceu com o máximo de detalhes. Quanto mais evidências, mais rápida a análise."
        aria-label="Descrição do problema"
      />
      <Feedback state={state} />
      <div className="flex gap-2">
        <Button type="submit" variant="danger" size="sm" disabled={pending}>
          {pending ? "Enviando..." : "Abrir disputa"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setOpen(false)}
        >
          Voltar
        </Button>
      </div>
    </form>
  );
}
