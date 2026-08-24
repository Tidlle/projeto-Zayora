"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { EVENT_CATEGORIES } from "@/lib/domain";
import { Select } from "@/components/ui/primitives";

export function EventFilters({
  cities,
}: {
  cities: { city: string; state: string }[];
}) {
  const router = useRouter();
  const params = useSearchParams();

  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("pagina");
    router.push(`/eventos${next.size ? `?${next}` : ""}`);
  }

  return (
    <div className="rounded-card border border-border bg-surface p-4">
      <p className="mb-4 flex items-center gap-2 text-sm font-semibold text-fg">
        <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filtros
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-fg-muted">
            Categoria
          </span>
          <Select
            value={params.get("categoria") ?? ""}
            onChange={(event) => update("categoria", event.target.value)}
          >
            <option value="">Todas as categorias</option>
            {EVENT_CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </Select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-fg-muted">
            Cidade
          </span>
          <Select
            value={params.get("cidade") ?? ""}
            onChange={(event) => update("cidade", event.target.value)}
          >
            <option value="">Todas as cidades</option>
            {cities.map((item) => (
              <option key={item.city} value={item.city}>
                {item.city} — {item.state}
              </option>
            ))}
          </Select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-fg-muted">
            Ordenar por
          </span>
          <Select
            value={params.get("ordem") ?? "relevancia"}
            onChange={(event) => update("ordem", event.target.value)}
          >
            <option value="relevancia">Relevância</option>
            <option value="data">Data mais próxima</option>
            <option value="preco">Menor preço</option>
            <option value="recentes">Adicionados recentemente</option>
          </Select>
        </label>
      </div>
    </div>
  );
}
