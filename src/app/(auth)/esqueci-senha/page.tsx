import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ForgotPasswordForm } from "../auth-form";

export const metadata: Metadata = { title: "Recuperar senha" };

export default async function ForgotPasswordPage() {
  if (await getCurrentUser()) redirect("/conta/compras");

  return (
    <>
      <h1 className="font-display text-2xl font-semibold text-fg">
        Recuperar senha
      </h1>
      <p className="mb-6 mt-1 text-sm text-fg-muted">
        Informe seu e-mail e enviaremos um link seguro para criar uma nova senha.
      </p>
      <ForgotPasswordForm />
    </>
  );
}
