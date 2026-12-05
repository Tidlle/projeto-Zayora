"use client";

import { useState } from "react";
import { ShoppingBag, Tag } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export function GuideRoleTabs({
  sellerSteps,
  buyerSteps,
}: {
  sellerSteps: string[];
  buyerSteps: string[];
}) {
  const [role, setRole] = useState<"buyer" | "seller">("buyer");
  const steps = role === "buyer" ? buyerSteps : sellerSteps;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3">
        {(
          [
            {
              key: "buyer" as const,
              icon: ShoppingBag,
              label: "Sou comprador",
              hint: "Como receber e conferir o ingresso",
            },
            {
              key: "seller" as const,
              icon: Tag,
              label: "Sou vendedor",
              hint: "Como transferir e comprovar o envio",
            },
          ]
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setRole(item.key)}
            aria-pressed={role === item.key}
            className={cn(
              "rounded-card border p-4 text-left transition",
              role === item.key
                ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_10%,transparent)]"
                : "border-border bg-surface hover:border-border-strong",
            )}
          >
            <item.icon
              className={cn(
                "mb-1.5 h-5 w-5",
                role === item.key
                  ? "text-[color:var(--brand)]"
                  : "text-fg-subtle",
              )}
              aria-hidden
            />
            <span className="block font-medium text-fg">{item.label}</span>
            <span className="block text-xs text-fg-muted">{item.hint}</span>
          </button>
        ))}
      </div>

      <ol className="space-y-3">
        {steps.map((step, index) => (
          <li key={step}>
            <Card className="flex items-start gap-4 p-5">
              <span className="gradient-brand flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold text-white">
                {index + 1}
              </span>
              <p className="pt-1 text-sm text-fg">{step}</p>
            </Card>
          </li>
        ))}
      </ol>
    </div>
  );
}
