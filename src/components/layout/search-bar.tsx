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
  compact = false,
}: {
  className?: string;
  defaultValue?: string;
  autoFocus?: boolean;
  compact?: boolean;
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
        "flex w-full min-w-0 items-center gap-1.5 rounded-pill border border-border bg-bg-elevated pl-3 pr-1.5 transition focus-within:border-[color:var(--brand)] sm:gap-2 sm:pl-3.5",
        compact ? "h-10" : "h-11",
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
        className="min-w-0 flex-1 bg-transparent text-xs text-fg outline-none placeholder:text-fg-subtle sm:text-sm"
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
          "inline-flex h-7 shrink-0 items-center gap-1 rounded-pill px-2 text-[11px] font-semibold transition sm:h-8 sm:px-2.5",
          smart
            ? "gradient-brand text-white"
            : "text-fg-subtle hover:bg-surface-hover hover:text-fg",
        )}
      >
        <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden />
        IA
      </button>
      <button
        type="submit"
        className="inline-flex h-7 shrink-0 items-center rounded-pill bg-surface-hover px-2.5 text-xs font-medium text-fg transition hover:bg-border sm:h-8 sm:px-3"
      >
        Buscar
      </button>
    </form>
  );
}
