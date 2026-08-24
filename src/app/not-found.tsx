import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center sm:px-6">
      <p className="font-display text-6xl font-semibold text-gradient-brand">
        404
      </p>
      <h1 className="mt-4 font-display text-2xl font-semibold text-fg">
        Não encontramos esta página
      </h1>
      <p className="mt-2 text-sm text-fg-muted">
        O link pode estar quebrado ou o evento já saiu do ar.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/eventos">Ver eventos</ButtonLink>
        <ButtonLink href="/" variant="secondary">
          Ir para a home
        </ButtonLink>
      </div>
    </div>
  );
}
