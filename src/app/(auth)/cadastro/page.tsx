import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { RegisterForm } from "../auth-form";

export const metadata: Metadata = { title: "Criar conta" };

export default async function RegisterPage(props: PageProps<"/cadastro">) {
  // Ver o comentário em /entrar: cookie válido + usuário inexistente = loop.
  if (await getCurrentUser()) redirect("/conta/compras");

  const { ref } = await props.searchParams;
  const referral = typeof ref === "string" ? ref.toUpperCase() : undefined;
  const googleEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
  );

  return (
    <>
      <h1 className="font-display text-2xl font-semibold text-fg">
        Criar conta grátis
      </h1>
      <p className="mb-6 mt-1 text-sm text-fg-muted">
        Leva menos de um minuto. Sem mensalidade — só 3% por venda concluída.
      </p>
      <RegisterForm referral={referral} googleEnabled={googleEnabled} />
    </>
  );
}
