"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function TabNav({
  tabs,
  label,
  className,
}: {
  tabs: { href: string; label: string; exact?: boolean }[];
  label: string;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <nav
      aria-label={label}
      className={cn(
        "no-scrollbar flex gap-0.5 overflow-x-auto overflow-y-hidden border-b border-border sm:gap-1",
        className,
      )}
    >
      {tabs.map((tab) => {
        const active = tab.exact
          ? pathname === tab.href
          : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 whitespace-nowrap border-b-2 px-2 py-2.5 text-xs font-medium transition sm:px-4 sm:text-sm",
              active
                ? "border-[color:var(--brand)] text-fg"
                : "border-transparent text-fg-muted hover:border-border-strong hover:text-fg",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
