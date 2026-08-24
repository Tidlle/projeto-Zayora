import type { ReactNode } from "react";

/** Casca das páginas institucionais e legais. */
export function LegalPage({
  title,
  updatedAt,
  intro,
  sections,
  children,
}: {
  title: string;
  updatedAt?: string;
  intro?: ReactNode;
  sections?: { heading: string; body: ReactNode }[];
  children?: ReactNode;
}) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-fg sm:text-4xl">
        {title}
      </h1>
      {updatedAt && (
        <p className="mt-2 text-xs text-fg-subtle">
          Última atualização: {updatedAt}
        </p>
      )}
      {intro && <p className="mt-5 text-fg-muted">{intro}</p>}

      {sections?.map((section, index) => (
        <section key={section.heading} className="mt-10">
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
