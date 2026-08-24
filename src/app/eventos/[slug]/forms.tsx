"use client";

import { useActionState } from "react";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/primitives";
import { formatBRL } from "@/lib/format";
import {
  addComment,
  removePriceAlert,
  savePriceAlert,
  type ActionState,
} from "./actions";

function Feedback({ state }: { state: ActionState }) {
  if (!state) return null;
  return (
    <p
      className={
        state.error
          ? "text-xs text-[color:var(--danger)]"
          : "text-xs text-[color:var(--success)]"
      }
    >
      {state.error ?? state.success}
    </p>
  );
}

export function PriceAlertForm({
  slug,
  current,
}: {
  slug: string;
  current: { maxPriceCents: number | null; quantity: number } | null;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    savePriceAlert,
    undefined,
  );

  return (
    <div className="rounded-card border border-border bg-surface p-5">
      <p className="flex items-center gap-2 font-medium text-fg">
        <BellRing className="h-4 w-4 text-[color:var(--brand)]" aria-hidden />
        Alerta de ingressos
      </p>
      <p className="mt-1 text-sm text-fg-muted">
        {current
          ? current.maxPriceCents
            ? `Você será avisado quando aparecer ingresso até ${formatBRL(current.maxPriceCents)}.`
            : "Você será avisado assim que um ingresso for anunciado."
          : "Defina o preço máximo e receba uma notificação quando aparecer."}
      </p>

      <form action={action} className="mt-4 space-y-3">
        <input type="hidden" name="slug" value={slug} />
        <Input
          name="maxPrice"
          inputMode="decimal"
          defaultValue={
            current?.maxPriceCents ? (current.maxPriceCents / 100).toFixed(2) : ""
          }
          placeholder="Preço máximo (opcional)"
          aria-label="Preço máximo"
        />
        <Select
          name="quantity"
          defaultValue={String(current?.quantity ?? 1)}
          aria-label="Quantidade desejada"
        >
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <option key={n} value={n}>
              {n} ingresso{n > 1 ? "s" : ""}
            </option>
          ))}
        </Select>
        <Feedback state={state} />
        <Button type="submit" variant="secondary" className="w-full" disabled={pending}>
          {pending ? "Salvando..." : current ? "Atualizar alerta" : "Criar alerta"}
        </Button>
      </form>

      {current && (
        <form action={removePriceAlert} className="mt-2">
          <input type="hidden" name="slug" value={slug} />
          <button
            type="submit"
            className="w-full rounded-pill py-2 text-xs text-fg-subtle transition hover:text-fg"
          >
            Remover alerta
          </button>
        </form>
      )}
    </div>
  );
}

export function CommentForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    addComment,
    undefined,
  );

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="slug" value={slug} />
      <Textarea
        name="body"
        rows={3}
        required
        placeholder="Pergunte sobre o evento ou combine detalhes com outros compradores..."
        aria-label="Comentário"
      />
      <Feedback state={state} />
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Publicando..." : "Publicar comentário"}
      </Button>
    </form>
  );
}
