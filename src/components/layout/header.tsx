import Link from "next/link";
import { Bell, CalendarDays, LayoutDashboard, Shield, Ticket } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Logo } from "@/components/brand/logo";
import { SearchBar } from "./search-bar";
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
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:h-16 sm:gap-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex shrink-0 items-center"
          aria-label="Zayora — início"
        >
          <Logo />
        </Link>

        <SearchBar className="mx-auto hidden max-w-xl md:flex" />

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

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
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
              <ButtonLink href="/cadastro" size="sm" className="px-3.5 text-xs sm:px-4 sm:text-sm">
                Criar conta
              </ButtonLink>
            </>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-2.5 sm:px-6 md:hidden">
        <SearchBar compact />
      </div>

      {user?.role === "ADMIN" && (
        <div className="border-t border-border bg-[color-mix(in_srgb,var(--brand)_10%,transparent)]">
          <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-3 overflow-x-auto whitespace-nowrap px-4 py-1.5 text-[11px] sm:gap-4 sm:px-6 sm:text-xs">
            <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-[color:var(--brand)]">
              <Shield className="h-3.5 w-3.5" />
              <span className="sm:hidden">Admin</span>
              <span className="hidden sm:inline">Modo administrador</span>
            </span>
            <Link
              href="/admin"
              className="inline-flex shrink-0 items-center gap-1 text-fg-muted hover:text-fg"
            >
              <LayoutDashboard className="h-3.5 w-3.5" /> Painel
            </Link>
            <Link
              href="/admin/eventos"
              className="inline-flex shrink-0 items-center gap-1 text-fg-muted hover:text-fg"
            >
              <CalendarDays className="h-3.5 w-3.5" /> Eventos
            </Link>
            <Link
              href="/admin/anuncios"
              className="inline-flex shrink-0 items-center gap-1 text-fg-muted hover:text-fg"
            >
              <Ticket className="h-3.5 w-3.5" /> Moderar
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
