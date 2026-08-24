import type { Metadata } from "next";
import { Handshake } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, EmptyState, SectionTitle } from "@/components/ui/primitives";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Parceiros",
  description: "Produtoras e casas de eventos que trabalham com o Zayora.",
};

export default async function PartnersPage() {
  const partners = await prisma.partner.findMany({
    orderBy: [{ featured: "desc" }, { name: "asc" }],
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
      <SectionTitle
        title="Parceiros"
        description="Produtoras, casas de eventos e bilheterias que integram o Zayora ao seu público."
      />

      {partners.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {partners.map((partner) => (
            <Card key={partner.id} className="p-6">
              <p className="font-display text-lg font-semibold text-fg">
                {partner.name}
              </p>
              {partner.description && (
                <p className="mt-1.5 text-sm text-fg-muted">
                  {partner.description}
                </p>
              )}
              {partner.url && (
                <a
                  href={partner.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-block text-sm font-medium text-[color:var(--brand)] hover:underline"
                >
                  Visitar site
                </a>
              )}
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Handshake className="h-8 w-8" />}
          title="Nenhum parceiro cadastrado"
          description="Os parceiros aparecem aqui assim que forem adicionados."
        />
      )}

      <section className="mt-14 rounded-card border border-border bg-bg-elevated px-6 py-10 text-center">
        <h2 className="font-display text-2xl font-semibold text-fg">
          Quer ser parceiro?
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-fg-muted">
          Se você produz eventos, podemos oferecer um canal oficial de revenda
          com pagamento em custódia para o seu público.
        </p>
        <ButtonLink href="/fale-conosco" className="mt-6">
          Falar com o time
        </ButtonLink>
      </section>
    </div>
  );
}
