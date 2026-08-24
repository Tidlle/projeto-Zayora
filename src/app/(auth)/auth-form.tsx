"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AlertCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/primitives";
import { login, register, type AuthState } from "./actions";

function Alert({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] px-3 py-2.5 text-sm text-[color:var(--danger)]"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    login,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {state?.error && <Alert message={state.error} />}

      <Field label="E-mail" required>
        <Input
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="voce@email.com"
        />
      </Field>

      <Field label="Senha" required>
        <Input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="••••••••"
        />
      </Field>

      <Button type="submit" disabled={pending} className="w-full" size="lg">
        {pending ? "Entrando..." : "Entrar"}
      </Button>

      <p className="text-center text-sm text-fg-muted">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-medium text-[color:var(--brand)]">
          Criar conta grátis
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm({ referral }: { referral?: string }) {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    register,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && <Alert message={state.error} />}

      {referral && (
        <p className="flex items-center gap-2 rounded-xl border border-[color-mix(in_srgb,var(--success)_35%,transparent)] bg-[color-mix(in_srgb,var(--success)_12%,transparent)] px-3 py-2.5 text-sm text-[color:var(--success)]">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />
          Você foi indicado por alguém — o código {referral} será aplicado.
        </p>
      )}
      {referral && <input type="hidden" name="referral" value={referral} />}

      <Field label="Nome completo" required>
        <Input name="name" autoComplete="name" required placeholder="Seu nome" />
      </Field>

      <Field label="E-mail" required>
        <Input
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="voce@email.com"
        />
      </Field>

      <Field label="Senha" required hint="Mínimo de 8 caracteres.">
        <Input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          placeholder="••••••••"
        />
      </Field>

      <label className="flex items-start gap-2.5 text-sm text-fg-muted">
        <input
          type="checkbox"
          name="accepted"
          required
          className="mt-0.5 h-4 w-4 accent-[color:var(--brand)]"
        />
        <span>
          Li e aceito os{" "}
          <Link href="/termos" className="text-[color:var(--brand)]">
            Termos de Uso
          </Link>{" "}
          e a{" "}
          <Link href="/privacidade" className="text-[color:var(--brand)]">
            Política de Privacidade
          </Link>
          .
        </span>
      </label>

      <Button type="submit" disabled={pending} className="w-full" size="lg">
        {pending ? "Criando conta..." : "Criar conta"}
      </Button>

      <p className="text-center text-sm text-fg-muted">
        Já tem conta?{" "}
        <Link href="/entrar" className="font-medium text-[color:var(--brand)]">
          Faça login
        </Link>
      </p>
    </form>
  );
}
