import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "../auth-form";

export const metadata: Metadata = { title: "Redefinir senha" };

export default async function ResetPasswordPage(
  props: PageProps<"/redefinir-senha">,
) {
  const { token } = await props.searchParams;
  const tokenStr = typeof token === "string" ? token : "";

  if (!tokenStr) {
    return (
      <>
        <h1 className="font-display text-2xl font-semibold text-fg">
          Link inválido
        </h1>
        <p className="mt-2 text-sm text-fg-muted">
          O link de redefinição está incompleto ou expirou.{" "}
          <Link
            href="/esqueci-senha"
            className="font-medium text-[color:var(--brand)] hover:underline"
          >
            Solicitar novo link
          </Link>
          .
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="font-display text-2xl font-semibold text-fg">
        Criar nova senha
      </h1>
      <p className="mb-6 mt-1 text-sm text-fg-muted">
        Escolha uma nova senha de pelo menos 8 caracteres para sua conta.
      </p>
      <ResetPasswordForm token={tokenStr} />
    </>
  );
}
