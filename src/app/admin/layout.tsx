import { Shield } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { TabNav } from "@/components/layout/tab-nav";

const tabs = [
  { href: "/admin", label: "Visão geral", exact: true },
  { href: "/admin/eventos", label: "Eventos" },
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

      <TabNav tabs={tabs} label="Seções do painel" className="mt-6" />

      <div className="mt-8">{children}</div>
    </div>
  );
}
