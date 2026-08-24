import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { LoginForm } from "../auth-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage(props: PageProps<"/entrar">) {
  if (await getSession()) redirect("/conta/compras");

  const { next } = await props.searchParams;
  const target = typeof next === "string" ? next : undefined;

  return (
    <>
      <h1 className="font-display text-2xl font-semibold text-fg">
        Entrar no Zayora
      </h1>
      <p className="mb-6 mt-1 text-sm text-fg-muted">
        Acesse para comprar, vender e acompanhar seus pedidos.
      </p>
      <LoginForm next={target} />
    </>
  );
}
