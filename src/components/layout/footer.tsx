import Link from "next/link";
import { Logo } from "@/components/brand/logo";

const columns = [
  {
    title: "Plataforma",
    links: [
      { href: "/eventos", label: "Eventos" },
      { href: "/anunciar", label: "Anunciar ingresso" },
      { href: "/como-funciona", label: "Como funciona" },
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
  {
    title: "Legal",
    links: [
      { href: "/termos", label: "Termos de uso" },
      { href: "/privacidade", label: "Política de privacidade" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-20 border-t border-border bg-bg-elevated">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-fg-muted">
            Compre e venda ingressos com pagamento retido em custódia até a
            confirmação da entrega.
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
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-fg-subtle sm:px-6">
          <p>
            © {new Date().getFullYear()} Zayora. Todos os direitos reservados.
          </p>
          <p>Projeto de demonstração — pagamentos são simulados.</p>
        </div>
      </div>
    </footer>
  );
}
