import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ShieldCheck, Store } from "lucide-react";
import { BOX_OFFICE_GUIDES } from "@/lib/box-offices";
import { Card, SectionTitle } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Guias de transferência por bilheteria",
  description:
    "Aprenda passo a passo como enviar e receber ingressos com segurança nas principais bilheterias oficiais do Brasil.",
};

export default function BoxOfficesIndexPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
      <SectionTitle
        title="Guias de transferência por bilheteria"
        description="Cada plataforma oficial tem um jeito próprio de transferir a titularidade do ingresso. Siga o passo a passo da bilheteria do seu evento para negociar sem erro."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {BOX_OFFICE_GUIDES.map((guide) => (
          <Link key={guide.slug} href={`/bilheterias/${guide.slug}`}>
            <Card className="flex h-full flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-border-strong">
              <div>
                <div className="flex items-center gap-2 text-[color:var(--brand)]">
                  <Store className="h-4 w-4" aria-hidden />
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Bilheteria oficial
                  </span>
                </div>
                <h2 className="mt-2 font-display text-xl font-semibold text-fg">
                  {guide.name}
                </h2>
                <p className="mt-1 text-xs font-medium text-fg-muted">
                  {guide.transferType}
                </p>
                <p className="mt-2.5 text-sm text-fg-subtle line-clamp-3">
                  {guide.summary}
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[color:var(--brand)]">
                Ver passo a passo <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </span>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="mt-12 flex items-start gap-3 p-5">
        <ShieldCheck
          className="mt-0.5 h-5 w-5 shrink-0 text-[color:var(--success)]"
          aria-hidden
        />
        <p className="text-sm text-fg-muted">
          <strong className="text-fg">Regra de ouro do Zayora:</strong> combine
          sempre pelo chat interno do pedido e nunca confirme o recebimento antes
          de ver o ingresso ativo no aplicativo oficial no seu próprio nome.
        </p>
      </Card>
    </div>
  );
}
