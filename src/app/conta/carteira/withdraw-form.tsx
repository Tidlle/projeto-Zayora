"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/primitives";
import { formatBRL } from "@/lib/format";
import { MIN_WITHDRAW_CENTS } from "@/lib/domain";
import { requestWithdraw, type AccountState } from "../actions";

export function WithdrawForm({
  hasPixKey,
  hasDocument,
  balanceCents,
}: {
  hasPixKey: boolean;
  hasDocument: boolean;
  balanceCents: number;
}) {
  const [state, action, pending] = useActionState<AccountState, FormData>(
    requestWithdraw,
    undefined,
  );

  if (!hasDocument || !hasPixKey) {
    return (
      <p className="text-sm text-fg-muted">
        Cadastre seu{" "}
        <Link href="/conta" className="text-[color:var(--brand)] hover:underline">
          CPF e chave Pix no perfil
        </Link>{" "}
        para liberar saques.
      </p>
    );
  }

  const canWithdraw = balanceCents >= MIN_WITHDRAW_CENTS;

  return (
    <form action={action} className="space-y-3">
      <div className="flex gap-2">
        <Input
          name="amount"
          inputMode="decimal"
          disabled={!canWithdraw || pending}
          defaultValue={canWithdraw ? (balanceCents / 100).toFixed(2).replace(".", ",") : ""}
          placeholder={`Mínimo ${formatBRL(MIN_WITHDRAW_CENTS)}`}
          aria-label="Valor do saque"
        />
        <Button type="submit" disabled={pending || !canWithdraw}>
          {pending ? "Enviando..." : "Sacar Pix"}
        </Button>
      </div>
      {!canWithdraw && (
        <p className="text-xs text-fg-subtle">
          Saque mínimo: {formatBRL(MIN_WITHDRAW_CENTS)}.
        </p>
      )}
      {state?.error && (
        <p className="text-sm text-[color:var(--danger)]">{state.error}</p>
      )}
      {state?.success && (
        <p className="text-sm text-[color:var(--success)]">{state.success}</p>
      )}
    </form>
  );
}
