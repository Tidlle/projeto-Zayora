import Link from "next/link";
import { Shield } from "lucide-react";
import { requireAdmin } from "@/lib/auth";

const tabs = [
  { href: "/admin", label: "Visão geral" },
  { href: "/admin/anuncios", label: "Moderação" },
  { href: "/admin/disputas", label: "Disputas" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="flex items-center gap-2 font-display text-2xl font-semibold tracking-tight text-fg">
        <Shield className="h-5 w-5 text-[color:var(--brand)]" aria-hidden />
        Painel administrativo
      </h1>

      <nav
        aria-label="Seções do painel"
        className="mt-6 flex gap-1 overflow-x-auto border-b border-border"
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
