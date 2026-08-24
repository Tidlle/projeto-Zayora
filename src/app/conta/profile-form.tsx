"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/primitives";
import { updateProfile, type AccountState } from "./actions";

export function ProfileForm({
  user,
}: {
  user: {
    name: string;
    email: string;
    phone: string | null;
    pixKey: string | null;
    bio: string | null;
  };
}) {
  const [state, action, pending] = useActionState<AccountState, FormData>(
    updateProfile,
    undefined,
  );

  return (
    <form action={action} className="max-w-lg space-y-5">
      <Field label="Nome completo" required>
        <Input name="name" defaultValue={user.name} required />
      </Field>

      <Field label="E-mail" hint="O e-mail de acesso não pode ser alterado.">
        <Input value={user.email} readOnly disabled />
      </Field>

      <Field label="Telefone (opcional)">
        <Input
          name="phone"
          defaultValue={user.phone ?? ""}
          placeholder="(11) 90000-0000"
        />
      </Field>

      <Field
        label="Chave Pix (opcional)"
        hint="Usada para receber o valor das suas vendas."
      >
        <Input
          name="pixKey"
          defaultValue={user.pixKey ?? ""}
          placeholder="CPF, e-mail, telefone ou chave aleatória"
        />
      </Field>

      <Field label="Sobre você (opcional)">
        <Textarea
          name="bio"
          rows={3}
          defaultValue={user.bio ?? ""}
          placeholder="Uma linha sobre você ajuda a passar confiança nas negociações."
        />
      </Field>

      {state?.error && (
        <p className="text-sm text-[color:var(--danger)]">{state.error}</p>
      )}
      {state?.success && (
        <p className="text-sm text-[color:var(--success)]">{state.success}</p>
      )}

      <Button type="submit" disabled={pending}>
        {pending ? "Salvando..." : "Salvar alterações"}
      </Button>
    </form>
  );
}
