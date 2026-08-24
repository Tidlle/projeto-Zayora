import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { formatBRL, publicName } from "@/lib/format";
import { Avatar } from "@/components/ui/primitives";

const tabs = [
  { href: "/conta/compras", label: "Compras" },
  { href: "/conta/anuncios", label: "Anúncios" },
  { href: "/conta/carteira", label: "Carteira" },
  { href: "/conta/notificacoes", label: "Notificações" },
  { href: "/conta", label: "Perfil" },
];

export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <header className="flex items-center gap-4">
        <Avatar name={user.name} size={52} />
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-fg">
            Olá, {publicName(user.name).split(" ")[0]}
          </h1>
          <p className="text-sm text-fg-muted">
            Saldo disponível:{" "}
            <strong className="text-fg">{formatBRL(user.balanceCents)}</strong>
          </p>
        </div>
      </header>

      <nav
        aria-label="Seções da conta"
        className="mt-8 flex gap-1 overflow-x-auto border-b border-border"
      >
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className="-mb-px whitespace-nowrap border-b-2 border-transparent px-4 py-2.5 text-sm font-medium text-fg-muted transition hover:border-border-strong hover:text-fg"
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      <div className="mt-8">{children}</div>
    </div>
  );
}
