"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { requestWithdraw, type AccountState } from "../actions";

export function WithdrawForm({
  hasPixKey,
  disabled,
}: {
  hasPixKey: boolean;
  disabled: boolean;
}) {
  const [state, action, pending] = useActionState<AccountState, FormData>(
    requestWithdraw,
    undefined,
  );

  if (!hasPixKey) {
    return (
      <p className="text-sm text-fg-muted">
        Cadastre sua chave Pix no{" "}
        <Link href="/conta" className="text-[color:var(--brand)] hover:underline">
          perfil
        </Link>{" "}
        para poder sacar.
      </p>
    );
  }

  return (
    <form action={action} className="space-y-2">
      {state?.error && (
        <p className="text-sm text-[color:var(--danger)]">{state.error}</p>
      )}
      {state?.success && (
        <p className="text-sm text-[color:var(--success)]">{state.success}</p>
      )}
      <Button type="submit" className="w-full" disabled={pending || disabled}>
        {pending ? "Solicitando..." : "Sacar via Pix"}
      </Button>
    </form>
  );
}
