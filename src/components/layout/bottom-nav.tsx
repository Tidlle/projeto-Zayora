"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Home, PlusCircle, User } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/", label: "Início", icon: Home },
  { href: "/eventos", label: "Eventos", icon: CalendarDays },
  { href: "/anunciar", label: "Anunciar", icon: PlusCircle },
];

export function BottomNav({ loggedIn }: { loggedIn: boolean }) {
  const pathname = usePathname();
  const account = loggedIn
    ? { href: "/conta/compras", label: "Conta", icon: User }
    : { href: "/entrar", label: "Entrar", icon: User };

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg/95 backdrop-blur-xl lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {[...items, account].map(({ href, label, icon: Icon }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-2.5 text-[11px] transition",
                  active ? "text-[color:var(--brand)]" : "text-fg-subtle",
                )}
              >
                <Icon className="h-5 w-5" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
