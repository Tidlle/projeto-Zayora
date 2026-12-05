import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const LEGAL_DOCS = [
  { href: "/termos", label: "Termos de serviço" },
  { href: "/privacidade", label: "Política de privacidade" },
  { href: "/reembolso", label: "Política de reembolso" },
] as const;

/** Casca padronizada das páginas jurídicas e de conformidade LGPD. */
export function LegalPage({
  title,
  currentPath,
  updatedAt,
  intro,
  sections,
  children,
}: {
  title: string;
  currentPath?: "/termos" | "/privacidade" | "/reembolso";
  updatedAt?: string;
  intro?: ReactNode;
  sections?: { id?: string; heading: string; body: ReactNode }[];
  children?: ReactNode;
}) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      {currentPath && (
        <nav
          aria-label="Documentos legais"
          className="mb-8 flex flex-wrap gap-2"
        >
          {LEGAL_DOCS.map((doc) => {
            const active = doc.href === currentPath;
            return (
              <Link
                key={doc.href}
                href={doc.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-pill border px-3.5 py-1.5 text-xs font-medium transition",
                  active
                    ? "border-[color:var(--brand)] bg-[color-mix(in_srgb,var(--brand)_14%,transparent)] text-fg"
                    : "border-border text-fg-muted hover:border-border-strong hover:text-fg",
                )}
              >
                {doc.label}
              </Link>
            );
          })}
        </nav>
      )}

      <h1 className="font-display text-3xl font-semibold tracking-tight text-fg sm:text-4xl">
        {title}
      </h1>
      {updatedAt && (
        <p className="mt-2 text-xs text-fg-subtle">
          Última atualização: {updatedAt}
        </p>
      )}
      {intro && (
        <div className="mt-5 rounded-card border border-border bg-bg-elevated p-4 text-sm leading-relaxed text-fg-muted">
          {intro}
        </div>
      )}

      {sections?.map((section, index) => (
        <section
          key={section.heading}
          id={section.id}
          className="mt-10 scroll-mt-24"
        >
          <h2 className="font-display text-xl font-semibold text-fg">
            {index + 1}. {section.heading}
          </h2>
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-fg-muted">
            {section.body}
          </div>
        </section>
      ))}

      {children}
    </article>
  );
}
