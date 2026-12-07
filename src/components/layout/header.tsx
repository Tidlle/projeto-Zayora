import Link from "next/link";
import { Bell, LayoutDashboard, Shield, Ticket } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Logo } from "@/components/brand/logo";
import { SearchBar } from "./search-bar";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";
import { ButtonLink } from "@/components/ui/button";

export async function Header() {
  const user = await getCurrentUser();
  const unreadCount = user
    ? await prisma.notification.count({
        where: { userId: user.id, readAt: null },
      })
    : 0;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex shrink-0 items-center"
          aria-label="Zayora — início"
        >
          <Logo className="hidden sm:inline-flex" />
          <Logo className="sm:hidden" showWordmark={false} />
        </Link>

        <SearchBar className="mx-auto max-w-xl" />

        <nav className="hidden items-center gap-1 whitespace-nowrap lg:flex">
          <Link
            href="/eventos"
            className="rounded-pill px-3 py-2 text-sm text-fg-muted transition hover:bg-surface-hover hover:text-fg"
          >
            Eventos
          </Link>
          <Link
            href="/anunciar"
            className="rounded-pill px-3 py-2 text-sm text-fg-muted transition hover:bg-surface-hover hover:text-fg"
          >
            Anunciar
          </Link>
          <Link
            href="/como-funciona"
            className="rounded-pill px-3 py-2 text-sm text-fg-muted transition hover:bg-surface-hover hover:text-fg"
          >
            Como funciona
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          <ThemeToggle />

          {user ? (
            <>
              <Link
                href="/conta/notificacoes"
                aria-label={`Notificações${unreadCount ? ` (${unreadCount} não lidas)` : ""}`}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-fg-muted transition hover:bg-surface-hover hover:text-fg"
              >
                <Bell
                  className={`h-[18px] w-[18px] ${unreadCount > 0 ? "animate-bell-ring text-fg" : ""}`}
                />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[color:var(--danger)] px-1 text-[10px] font-bold text-white shadow-sm">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Link>
              <UserMenu
                name={user.name}
                email={user.email}
                isAdmin={user.role === "ADMIN"}
              />
            </>
          ) : (
            <>
              <Link
                href="/entrar"
                className="hidden rounded-pill px-3 py-2 text-sm text-fg-muted transition hover:text-fg sm:inline-flex"
              >
                Entrar
              </Link>
              <ButtonLink href="/cadastro" size="sm">
                Criar conta
              </ButtonLink>
            </>
          )}
        </div>
      </div>

      {user?.role === "ADMIN" && (
        <div className="border-t border-border bg-[color-mix(in_srgb,var(--brand)_10%,transparent)]">
          <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-1.5 text-xs sm:px-6">
            <span className="inline-flex items-center gap-1.5 font-medium text-[color:var(--brand)]">
              <Shield className="h-3.5 w-3.5" /> Modo administrador
            </span>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 text-fg-muted hover:text-fg"
            >
              <LayoutDashboard className="h-3.5 w-3.5" /> Painel
            </Link>
            <Link
              href="/admin/anuncios"
              className="inline-flex items-center gap-1 text-fg-muted hover:text-fg"
            >
              <Ticket className="h-3.5 w-3.5" /> Moderar anúncios
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
