import { Logo } from "@/components/brand/logo";
import { ShieldCheck, Sparkles, Wallet } from "lucide-react";

const highlights = [
  {
    icon: Wallet,
    title: "Dinheiro protegido",
    text: "O pagamento fica retido até você confirmar que recebeu o ingresso.",
  },
  {
    icon: ShieldCheck,
    title: "Anúncios verificados",
    text: "Cada anúncio passa por checagem antes de ficar visível.",
  },
  {
    icon: Sparkles,
    title: "Preço justo com IA",
    text: "Comparamos com o mercado do evento e mostramos se o preço faz sentido.",
  },
];

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:py-20">
      <div className="hidden lg:block">
        <Logo />
        <h1 className="mt-8 max-w-md font-display text-4xl font-semibold leading-tight tracking-tight text-fg">
          Compre e venda ingressos{" "}
          <span className="text-gradient-brand">com segurança</span>.
        </h1>
        <p className="mt-4 max-w-md text-fg-muted">
          O Zayora fica no meio da negociação: o comprador paga, o dinheiro fica
          em custódia e o vendedor só recebe depois da confirmação.
        </p>

        <ul className="mt-10 space-y-5">
          {highlights.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3.5">
              <span className="ring-gradient mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-bg-elevated">
                <Icon className="h-4 w-4 text-[color:var(--brand)]" aria-hidden />
              </span>
              <div>
                <p className="font-medium text-fg">{title}</p>
                <p className="text-sm text-fg-muted">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mx-auto w-full max-w-md">
        <div className="rounded-card border border-border bg-bg-elevated p-6 shadow-soft sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}
