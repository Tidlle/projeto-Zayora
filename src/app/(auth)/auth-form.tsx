"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AlertCircle, CheckCircle2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/primitives";
import {
  login,
  register,
  requestPasswordReset,
  resetPassword,
  type AuthState,
} from "./actions";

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

function GoogleButton({ next }: { next?: string }) {
  const href = next
    ? `/api/auth/google?next=${encodeURIComponent(next)}`
    : "/api/auth/google";
  return (
    <>
      <a
        href={href}
        className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-pill border border-border-strong bg-surface px-5 text-sm font-medium text-fg transition hover:bg-surface-hover"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden>
          <path
            fill="currentColor"
            d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
          />
        </svg>
        Continuar com Google
      </a>
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-border" />
        <span className="mx-3 shrink text-xs text-fg-subtle">ou com e-mail</span>
        <div className="flex-grow border-t border-border" />
      </div>
    </>
  );
}

export function LoginForm({
  next,
  googleEnabled,
}: {
  next?: string;
  googleEnabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    login,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      {googleEnabled && <GoogleButton next={next} />}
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

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-sm font-medium text-fg">
            Senha<span className="ml-0.5 text-[color:var(--danger)]">*</span>
          </label>
          <Link
            href="/esqueci-senha"
            className="text-xs font-medium text-[color:var(--brand)] hover:underline"
          >
            Esqueceu a senha?
          </Link>
        </div>
        <Input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="••••••••"
        />
      </div>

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

export function RegisterForm({
  referral,
  googleEnabled,
}: {
  referral?: string;
  googleEnabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    register,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      {googleEnabled && <GoogleButton />}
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
          Declaro ter 18 anos ou mais e aceito os{" "}
          <Link href="/termos" className="text-[color:var(--brand)] hover:underline">
            Termos de Serviço
          </Link>
          , a{" "}
          <Link href="/privacidade" className="text-[color:var(--brand)] hover:underline">
            Política de Privacidade
          </Link>{" "}
          e a{" "}
          <Link href="/reembolso" className="text-[color:var(--brand)] hover:underline">
            Política de Reembolso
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

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    requestPasswordReset,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && <Alert message={state.error} />}
      {state?.success && (
        <div className="space-y-2 rounded-xl border border-[color-mix(in_srgb,var(--success)_35%,transparent)] bg-[color-mix(in_srgb,var(--success)_12%,transparent)] px-3 py-2.5 text-sm text-[color:var(--success)]">
          <p className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {state.success}
          </p>
          {state.devResetUrl && (
            <p className="text-xs text-fg">
              Modo dev:{" "}
              <Link
                href={state.devResetUrl}
                className="font-medium text-[color:var(--brand)] underline"
              >
                Abrir link de redefinição agora
              </Link>
            </p>
          )}
        </div>
      )}

      <Field label="E-mail da sua conta" required>
        <Input
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="voce@email.com"
        />
      </Field>

      <Button type="submit" disabled={pending} className="w-full" size="lg">
        {pending ? "Enviando..." : "Enviar link de recuperação"}
      </Button>

      <p className="text-center text-sm text-fg-muted">
        Lembrou a senha?{" "}
        <Link href="/entrar" className="font-medium text-[color:var(--brand)]">
          Voltar para o login
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    resetPassword,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {state?.error && <Alert message={state.error} />}

      <Field label="Nova senha" required hint="Mínimo de 8 caracteres.">
        <Input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          placeholder="••••••••"
        />
      </Field>

      <Button type="submit" disabled={pending} className="w-full" size="lg">
        {pending ? "Salvando..." : "Salvar nova senha"}
      </Button>
    </form>
  );
}
