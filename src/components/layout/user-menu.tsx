"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Gift,
  LogOut,
  Megaphone,
  Settings,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import { Avatar } from "@/components/ui/primitives";
import { logout } from "@/app/(auth)/actions";

const links = [
  { href: "/conta/compras", label: "Minhas compras", icon: ShoppingBag },
  { href: "/conta/anuncios", label: "Meus anúncios", icon: Megaphone },
  { href: "/conta/carteira", label: "Carteira", icon: Wallet },
  { href: "/indique", label: "Indique e ganhe", icon: Gift },
  { href: "/conta", label: "Configurações", icon: Settings },
];

export function UserMenu({
  name,
  email,
  isAdmin,
}: {
  name: string;
  email: string;
  isAdmin: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Abrir menu da conta"
        className="ml-1 rounded-full ring-offset-2 ring-offset-bg transition hover:opacity-90"
      >
        <Avatar name={name} size={34} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-11 w-60 overflow-hidden rounded-card border border-border bg-bg-elevated shadow-soft"
        >
          <div className="border-b border-border px-4 py-3">
            <p className="truncate text-sm font-medium text-fg">{name}</p>
            <p className="truncate text-xs text-fg-subtle">{email}</p>
          </div>
          <div className="py-1">
            {links.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2 text-sm text-fg-muted transition hover:bg-surface-hover hover:text-fg"
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </Link>
            ))}
            {isAdmin && (
              <Link
                href="/admin"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2 text-sm text-[color:var(--brand)] transition hover:bg-surface-hover"
              >
                <Settings className="h-4 w-4" aria-hidden />
                Painel admin
              </Link>
            )}
          </div>
          <form action={logout} className="border-t border-border">
            <button
              type="submit"
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-fg-muted transition hover:bg-surface-hover hover:text-fg"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              Sair
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
