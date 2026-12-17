"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/primitives";
import { formatCPF, formatPhone } from "@/lib/validation";
import { AddressAndSelfieFields } from "@/components/auth/address-and-selfie-fields";
import { updateProfile, type AccountState } from "./actions";

export function ProfileForm({
  user,
}: {
  user: {
    name: string;
    email: string;
    document: string | null;
    phone: string | null;
    pixKey: string | null;
    bio: string | null;
    selfieUrl: string | null;
    zipCode: string | null;
    street: string | null;
    number: string | null;
    complement: string | null;
    neighborhood: string | null;
    city: string | null;
    state: string | null;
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

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="CPF"
          hint={
            user.document
              ? "CPF validado e vinculado à conta."
              : "Necessário para anunciar e sacar."
          }
        >
          <Input
            name="document"
            inputMode="numeric"
            defaultValue={user.document ? formatCPF(user.document) : ""}
            readOnly={Boolean(user.document)}
            placeholder="000.000.000-00"
          />
        </Field>

        <Field
          label="WhatsApp"
          hint="Usado para avisos importantes de compra e venda."
        >
          <Input
            name="phone"
            inputMode="tel"
            defaultValue={user.phone ? formatPhone(user.phone) : ""}
            placeholder="(11) 90000-0000"
          />
        </Field>
      </div>

      <Field
        label="Chave Pix"
        hint="Usada para receber suas vendas (se for CPF, precisa ser o mesmo da conta)."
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

      <AddressAndSelfieFields
        initialAddress={{
          zipCode: user.zipCode,
          street: user.street,
          number: user.number,
          complement: user.complement,
          neighborhood: user.neighborhood,
          city: user.city,
          state: user.state,
        }}
        existingSelfieUrl={user.selfieUrl}
      />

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
