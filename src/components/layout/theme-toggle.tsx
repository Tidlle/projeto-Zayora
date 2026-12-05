"use client";

import { Moon, Sun } from "lucide-react";

/**
 * O tema vive em data-theme no <html>, renderizado pelo servidor a partir de um
 * cookie. O ícone é decidido por CSS (ver globals.css) para que o botão não
 * precise de estado — só lemos o tema atual no clique.
 */
export function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const current =
      root.dataset.theme ??
      (window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark");
    const next = current === "light" ? "dark" : "light";

    root.dataset.theme = next;
    document.cookie = `zayora-theme=${next};path=/;max-age=${60 * 60 * 24 * 365};samesite=lax`;
  }

  return (
    <button
      type="button"
      onClick={toggle}
      title="Alternar entre modo claro e escuro"
      aria-label="Alternar entre modo claro e escuro"
      className="group inline-flex h-9 w-9 items-center justify-center rounded-full text-fg-muted transition hover:bg-surface-hover hover:text-fg active:scale-90"
    >
      <Sun
        className="theme-action-light h-[18px] w-[18px] transition-transform duration-300 group-hover:rotate-45"
        aria-hidden
      />
      <Moon
        className="theme-action-dark h-[18px] w-[18px] transition-transform duration-300 group-hover:-rotate-12"
        aria-hidden
      />
    </button>
  );
}
