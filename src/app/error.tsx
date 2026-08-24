"use client";

import { Button, ButtonLink } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center sm:px-6">
      <h1 className="font-display text-2xl font-semibold text-fg">
        Algo deu errado
      </h1>
      <p className="mt-2 text-sm text-fg-muted">
        Tivemos um problema ao carregar esta página. Tente novamente — se
        persistir, fale com o suporte.
      </p>
      {error.digest && (
        <code className="mt-4 rounded-pill bg-surface px-3 py-1 text-xs text-fg-subtle">
          {error.digest}
        </code>
      )}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button type="button" onClick={reset}>
          Tentar novamente
        </Button>
        <ButtonLink href="/" variant="secondary">
          Ir para a home
        </ButtonLink>
      </div>
    </div>
  );
}
