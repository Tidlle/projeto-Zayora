import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { paymentsIsLive } from "@/lib/payments";
import { CookiePreferencesButton } from "./cookie-banner";

const columns = [
  {
    title: "Plataforma",
    links: [
      { href: "/eventos", label: "Eventos" },
      { href: "/anunciar", label: "Anunciar ingresso" },
      { href: "/como-funciona", label: "Como funciona" },
      { href: "/bilheterias", label: "Guias de bilheterias" },
      { href: "/inteligencia-artificial", label: "Inteligência Artificial" },
    ],
  },
  {
    title: "Zayora",
    links: [
      { href: "/parceiros", label: "Parceiros" },
      { href: "/indique", label: "Indique e ganhe" },
      { href: "/fale-conosco", label: "Fale conosco" },
    ],
  },
];

const legalLinks = [
  { href: "/termos", label: "Termos de serviço" },
  { href: "/privacidade", label: "Política de privacidade" },
  { href: "/reembolso", label: "Política de reembolso" },
];

export function Footer() {
  const livePayments = paymentsIsLive();

  return (
    <footer className="mt-20 border-t border-border bg-bg-elevated">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-fg-muted">
            Marketplace independente de compra e revenda de ingressos entre fãs,
            com pagamento retido em custódia até a confirmação da entrega.
          </p>
          <p className="mt-3 max-w-xs text-xs text-fg-subtle">
            O Zayora não é a bilheteria oficial nem o organizador dos eventos.
            Os preços são definidos livremente pelos vendedores.
          </p>
        </div>

        {columns.map((column) => (
          <div key={column.title}>
            <h3 className="mb-3 text-sm font-semibold text-fg">
              {column.title}
            </h3>
            <ul className="space-y-2">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-fg-muted transition hover:text-fg"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div>
          <h3 className="mb-3 text-sm font-semibold text-fg">
            Jurídico e LGPD
          </h3>
          <ul className="space-y-2">
            {legalLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-sm text-fg-muted transition hover:text-fg"
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <CookiePreferencesButton />
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-fg-subtle sm:px-6">
          <p>
            © {new Date().getFullYear()} Zayora Intermediação Digital. Todos os
            direitos reservados. Encarregado de Dados (DPO):{" "}
            <span className="text-fg-muted">privacidade@zayora.com</span>
          </p>
          {!livePayments && (
            <p>Ambiente de demonstração — pagamentos em modo simulado.</p>
          )}
        </div>
      </div>
    </footer>
  );
}
