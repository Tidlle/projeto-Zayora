"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Paperclip,
  QrCode,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/primitives";
import {
  ConfirmModal,
  FileDropzone,
  HoldToConfirmButton,
  useToast,
} from "@/components/ui/interactive";
import {
  BUYER_FEE_RATE,
  calcBuyerServiceFeeCents,
  calcPaymentFeeCents,
  DISPUTE_REASONS,
} from "@/lib/domain";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  cancelOrder,
  checkPurchasePayment,
  confirmReceipt,
  markDelivered,
  openDispute,
  payOrder,
  sendOrderMessage,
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
  subtotalCents,
  absorbsBuyerFee = false,
  isLiveGateway,
  existingCharge,
}: {
  orderId: string;
  subtotalCents: number;
  absorbsBuyerFee?: boolean;
  isLiveGateway: boolean;
  existingCharge?: {
    method: string | null;
    pixQrCode: string | null;
    pixCopyPaste: string | null;
    paymentUrl: string | null;
  };
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [state, action, pending] = useActionState<ActionState, FormData>(
    payOrder,
    undefined,
  );
  const [confirmState, confirmAction, confirmPending] = useActionState<
    ActionState,
    FormData
  >(checkPurchasePayment, undefined);
  const [method, setMethod] = useState<"PIX" | "CARTAO">(
    existingCharge?.method === "CARTAO" ? "CARTAO" : "PIX",
  );
  const [copied, setCopied] = useState(false);

  const buyerServiceFeeCents = calcBuyerServiceFeeCents(subtotalCents);
  const feeCents = calcPaymentFeeCents(subtotalCents, method);
  const totalCents = subtotalCents + buyerServiceFeeCents + feeCents;
  const buyerFeePct = Math.round(BUYER_FEE_RATE * 100);
  void absorbsBuyerFee;
  const hasPendingExternal = Boolean(
    existingCharge?.pixCopyPaste || existingCharge?.paymentUrl,
  );

  useEffect(() => {
    if (!hasPendingExternal) return;
    const timer = setInterval(() => {
      router.refresh();
    }, 6000);
    return () => clearInterval(timer);
  }, [hasPendingExternal, router]);

  async function copyPix() {
    if (!existingCharge?.pixCopyPaste) return;
    await navigator.clipboard.writeText(existingCharge.pixCopyPaste);
    setCopied(true);
    toast({
      title: "Código Pix copiado!",
      description: "Cole no aplicativo do seu banco para concluir o pagamento.",
      tone: "success",
    });
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <div className="space-y-4">
      <form action={action} className="space-y-4">
        <input type="hidden" name="orderId" value={orderId} />
        <input type="hidden" name="method" value={method} />

        <div className="grid grid-cols-2 gap-3">
          {(
            [
              {
                key: "PIX" as const,
                icon: QrCode,
                label: "Pix",
                hint: `Taxa fixa ${formatBRL(calcPaymentFeeCents(subtotalCents, "PIX"))}`,
              },
              {
                key: "CARTAO" as const,
                icon: CreditCard,
                label: "Cartão",
                hint: `Taxa ${formatBRL(calcPaymentFeeCents(subtotalCents, "CARTAO"))}`,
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

        <div className="rounded-xl bg-bg px-3.5 py-2.5 text-xs text-fg-muted space-y-1">
          <div className="flex justify-between">
            <span>Ingressos</span>
            <span>{formatBRL(subtotalCents)}</span>
          </div>
          <div className="flex justify-between">
            <span>Taxa de serviço Zayora ({buyerFeePct}%)</span>
            <span>{formatBRL(buyerServiceFeeCents)}</span>
          </div>
          <div className="flex justify-between">
            <span>Taxa do meio de pagamento ({method === "PIX" ? "Pix" : "Cartão"})</span>
            <span>
              {absorbsBuyerFee ? "Grátis (paga pelo vendedor)" : formatBRL(feeCents)}
            </span>
          </div>
          <div className="flex justify-between border-t border-border pt-1.5 font-medium text-fg">
            <span>Total a pagar</span>
            <span>{formatBRL(totalCents)}</span>
          </div>
        </div>

        {!isLiveGateway && (
          <p className="rounded-xl border border-dashed border-border px-3 py-2.5 text-xs text-fg-subtle">
            Modo demonstração local (Asaas sem chave configurada): ao clicar, o
            pagamento é aprovado na hora e entra em custódia.
          </p>
        )}

        <Feedback state={state} />

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending
            ? "Processando..."
            : isLiveGateway
              ? `Gerar pagamento (${formatBRL(totalCents)})`
              : `Compra efetuada (${formatBRL(totalCents)})`}
        </Button>
      </form>

      {hasPendingExternal && (
        <form action={confirmAction} className="space-y-2">
          <input type="hidden" name="orderId" value={orderId} />
          <Feedback state={confirmState} />
          <Button
            type="submit"
            size="lg"
            variant="secondary"
            className="w-full"
            disabled={confirmPending}
          >
            {confirmPending ? "Verificando pagamento..." : "Compra efetuada"}
          </Button>
        </form>
      )}

      {existingCharge?.pixQrCode && (
        <div className="rounded-xl border border-border bg-bg p-4 text-center space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={existingCharge.pixQrCode}
            alt="QR Code Pix"
            className="mx-auto h-44 w-44 rounded-lg bg-white p-2"
          />
          {existingCharge.pixCopyPaste && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={copyPix}
              className="w-full"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" aria-hidden /> Código copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden /> Copiar Pix Copia e Cola
                </>
              )}
            </Button>
          )}
          <p className="text-xs text-fg-subtle">
            Assim que o banco confirmar o Pix, seu pedido avança sozinho.
          </p>
        </div>
      )}

      {existingCharge?.paymentUrl && (
        <a
          href={existingCharge.paymentUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-pill border border-border-strong px-5 text-sm font-medium text-fg transition hover:bg-surface-hover"
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          Abrir fatura segura no Asaas
        </a>
      )}
    </div>
  );
}

export function DeliveryPanel({ orderId }: { orderId: string }) {
  const { toast } = useToast();
  const [state, action, pending] = useActionState<ActionState, FormData>(
    markDelivered,
    undefined,
  );

  useEffect(() => {
    if (state?.success) {
      toast({
        title: "Entrega registrada!",
        description: "O comprador já foi notificado para conferir o ingresso.",
        tone: "success",
      });
    }
  }, [state, toast]);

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
      <div>
        <label className="mb-1.5 block text-xs font-medium text-fg-muted">
          Anexar ingresso ou comprovante
        </label>
        <FileDropzone
          name="file"
          compact
          disabled={pending}
          label="Arraste o PDF/print aqui ou clique"
          hint="PNG, JPG, WebP ou PDF até 8 MB"
        />
      </div>
      <Input
        name="fileUrl"
        type="url"
        placeholder="Ou cole um link HTTPS (opcional)"
        aria-label="Link do ingresso"
      />
      <Feedback state={state} />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Registrando envio..." : "Enviado"}
      </Button>
    </form>
  );
}

export function ConfirmPanel({ orderId }: { orderId: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const { toast } = useToast();
  const [state, action, pending] = useActionState<ActionState, FormData>(
    confirmReceipt,
    undefined,
  );

  useEffect(() => {
    if (state?.success) {
      toast({
        title: "Pagamento liberado!",
        description: "Pedido concluído com sucesso. Bom evento!",
        tone: "success",
      });
    }
  }, [state, toast]);

  return (
    <div className="space-y-3">
      <form ref={formRef} action={action} className="space-y-3">
        <input type="hidden" name="orderId" value={orderId} />
        <Feedback state={state} />
        <Button
          type="button"
          size="lg"
          className="w-full"
          disabled={pending}
          onClick={() => setModalOpen(true)}
        >
          {pending ? "Confirmando..." : "Recebido"}
        </Button>
      </form>
      <p className="text-center text-xs text-fg-subtle">
        Só clique em “Recebido” depois de conferir que o ingresso está ativo no seu nome.
      </p>

      <ConfirmModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Confirmar que o ingresso foi recebido?"
        description="Confirme apenas se o ingresso já está ativo no seu nome na bilheteria oficial."
      >
        <div className="space-y-3">
          <HoldToConfirmButton
            disabled={pending}
            onConfirmed={() => {
              setModalOpen(false);
              formRef.current?.requestSubmit();
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={() => setModalOpen(false)}
          >
            Ainda vou conferir o ingresso
          </Button>
        </div>
      </ConfirmModal>
    </div>
  );
}

export function CancelButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionState, FormData>(
    cancelOrder,
    undefined,
  );

  useEffect(() => {
    if (state?.success) {
      router.refresh();
    }
  }, [state, router]);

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

export type ChatMessageItem = {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  attachmentUrl: string | null;
  createdAtLabel: string;
};

export function OrderChat({
  orderId,
  currentUserId,
  messages,
  closed,
}: {
  orderId: string;
  currentUserId: string;
  messages: ChatMessageItem[];
  closed: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [state, action, pending] = useActionState<ActionState, FormData>(
    sendOrderMessage,
    undefined,
  );

  useEffect(() => {
    if (state?.success) {
      formRef.current?.reset();
      toast({ title: "Mensagem enviada", tone: "success" });
    }
  }, [state, toast]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  useEffect(() => {
    if (closed) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, 12000);
    return () => clearInterval(timer);
  }, [closed, router]);

  return (
    <div className="space-y-4">
      {messages.length > 0 ? (
        <ul
          ref={listRef}
          className="max-h-80 space-y-3 overflow-y-auto rounded-xl border border-border bg-bg p-3.5"
        >
          {messages.map((msg) => {
            const mine = msg.senderId === currentUserId;
            return (
              <li
                key={msg.id}
                className={cn(
                  "flex flex-col",
                  mine ? "items-end" : "items-start",
                )}
              >
                <div
                  className={cn(
                    "max-w-[85%] px-3.5 py-2.5 text-sm shadow-sm",
                    mine
                      ? "rounded-2xl rounded-br-sm gradient-brand text-white"
                      : "rounded-2xl rounded-bl-sm border border-border bg-surface text-fg",
                  )}
                >
                  <p
                    className={cn(
                      "mb-0.5 text-[11px] font-medium",
                      mine ? "text-white/80" : "text-fg-subtle",
                    )}
                  >
                    {mine ? "Você" : msg.senderName} · {msg.createdAtLabel}
                  </p>
                  <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                  {msg.attachmentUrl && (
                    <a
                      href={msg.attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={cn(
                        "mt-1.5 inline-flex items-center gap-1 text-xs font-semibold underline",
                        mine ? "text-white" : "text-[color:var(--brand)]",
                      )}
                    >
                      <Paperclip className="h-3.5 w-3.5" aria-hidden />
                      Abrir anexo
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-border bg-bg px-3 py-5 text-center text-xs text-fg-subtle">
          Use este chat para combinar a transferência do ingresso ou tirar dúvidas com segurança.
        </p>
      )}

      {!closed && (
        <form ref={formRef} action={action} className="space-y-2.5">
          <input type="hidden" name="orderId" value={orderId} />
          <Textarea
            name="body"
            rows={2}
            required
            maxLength={1500}
            placeholder="Escreva uma mensagem para a outra parte..."
            aria-label="Mensagem no pedido"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="file"
              name="attachment"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              aria-label="Anexar arquivo"
              className="min-w-0 max-w-[195px] text-xs text-fg-muted file:mr-2 file:rounded-pill file:border-0 file:bg-surface-hover file:px-3 file:py-1 file:text-xs file:font-medium file:text-fg hover:file:bg-border sm:max-w-[230px]"
            />
            <Button type="submit" size="sm" disabled={pending}>
              <Send className="h-3.5 w-3.5" aria-hidden />
              {pending ? "Enviando..." : "Enviar"}
            </Button>
          </div>
          {state?.error && <Feedback state={state} />}
        </form>
      )}
    </div>
  );
}
