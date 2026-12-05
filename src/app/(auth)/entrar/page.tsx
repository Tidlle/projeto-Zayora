import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "../auth-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage(props: PageProps<"/entrar">) {
  // Checagem no banco, não só no cookie: um JWT válido cujo usuário não existe
  // mais faria esta página redirecionar para /conta, que redirecionaria de
  // volta para cá — loop infinito.
  if (await getCurrentUser()) redirect("/conta/compras");

  const { next } = await props.searchParams;
  const target = typeof next === "string" ? next : undefined;
  const googleEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
  );

  return (
    <>
      <h1 className="font-display text-2xl font-semibold text-fg">
        Entrar no Zayora
      </h1>
      <p className="mb-6 mt-1 text-sm text-fg-muted">
        Acesse para comprar, vender e acompanhar seus pedidos.
      </p>
      <LoginForm next={target} googleEnabled={googleEnabled} />
    </>
  );
}
