"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Search, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const AI_PLACEHOLDERS = [
  'Busca IA: "techno em SP nesse fim de semana"',
  'Busca IA: "show até 200 reais em BH"',
  'Busca IA: "festival esse mês no Rio"',
];

export function SearchBar({
  className,
  defaultValue = "",
  autoFocus,
}: {
  className?: string;
  defaultValue?: string;
  autoFocus?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(defaultValue);
  const [smart, setSmart] = useState(true);

  // Começa sempre no primeiro exemplo (igual no servidor, sem hydration
  // mismatch) e só depois passa a alternar.
  const [hint, setHint] = useState(0);
  useEffect(() => {
    const timer = setInterval(
      () => setHint((index) => (index + 1) % AI_PLACEHOLDERS.length),
      4500,
    );
    return () => clearInterval(timer);
  }, []);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const query = value.trim();
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (smart && query) params.set("ia", "1");
    router.push(`/eventos${params.size ? `?${params}` : ""}`);
  }

  return (
    <form
      onSubmit={submit}
      role="search"
      className={cn(
        "flex h-11 w-full items-center gap-2 rounded-pill border border-border bg-bg-elevated pl-3.5 pr-1.5 transition focus-within:border-[color:var(--brand)]",
        className,
      )}
    >
      <Search className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden />
      <input
        value={value}
        autoFocus={autoFocus}
        onChange={(event) => setValue(event.target.value)}
        placeholder={
          smart ? AI_PLACEHOLDERS[hint] : "Buscar eventos, artistas ou locais..."
        }
        aria-label="Buscar eventos"
        className="min-w-0 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle"
      />
      <button
        type="button"
        onClick={() => setSmart((on) => !on)}
        aria-pressed={smart}
        title={
          smart
            ? "Busca inteligente ativada — escreva em linguagem natural"
            : "Ativar busca inteligente"
        }
        className={cn(
          "inline-flex h-8 items-center gap-1 rounded-pill px-2.5 text-[11px] font-semibold transition",
          smart
            ? "gradient-brand text-white"
            : "text-fg-subtle hover:bg-surface-hover hover:text-fg",
        )}
      >
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
        IA
      </button>
      <button
        type="submit"
        className="inline-flex h-8 items-center rounded-pill bg-surface-hover px-3 text-xs font-medium text-fg transition hover:bg-border"
      >
        Buscar
      </button>
    </form>
  );
}
