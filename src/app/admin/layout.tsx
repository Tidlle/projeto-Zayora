import { Shield } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TabNav } from "@/components/layout/tab-nav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [, pendingListings, openDisputes] = await Promise.all([
    requireAdmin(),
    prisma.listing.count({ where: { status: "PENDING" } }),
    prisma.dispute.count({ where: { status: { in: ["ABERTA", "EM_ANALISE"] } } }),
  ]);

  const tabs = [
    { href: "/admin", label: "Visão geral", exact: true },
    { href: "/admin/eventos", label: "Eventos" },
    { href: "/admin/anuncios", label: "Moderação", badge: pendingListings },
    { href: "/admin/disputas", label: "Disputas", badge: openDisputes },
    { href: "/admin/usuarios", label: "Usuários" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-1">
        <h1 className="flex items-center gap-2.5 font-display text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] text-[color:var(--brand)]">
            <Shield className="h-5 w-5" aria-hidden />
          </span>
          Painel administrativo
        </h1>
        <p className="text-sm text-fg-muted">
          Gerencie o catálogo oficial de eventos, modere anúncios e acompanhe pedidos em custódia.
        </p>
      </div>

      <TabNav tabs={tabs} label="Seções do painel" className="mt-6" />

      <div className="mt-8">{children}</div>
    </div>
  );
}
