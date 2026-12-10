export default function EventLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando evento"
      className="mx-auto max-w-6xl animate-pulse px-4 py-8 sm:px-6"
    >
      <div className="overflow-hidden rounded-card border border-border bg-surface">
        <div className="aspect-[21/8] bg-surface-hover" />
        <div className="flex flex-wrap gap-4 px-5 py-4 sm:px-8">
          <div className="h-4 w-44 rounded bg-surface-hover" />
          <div className="h-4 w-36 rounded bg-surface-hover" />
          <div className="h-4 w-28 rounded bg-surface-hover" />
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 rounded-card border border-border bg-surface p-5"
            >
              <div className="flex justify-between">
                <div className="space-y-2">
                  <div className="h-4 w-32 rounded bg-surface-hover" />
                  <div className="h-3 w-48 rounded bg-surface-hover" />
                </div>
                <div className="h-7 w-24 rounded bg-surface-hover" />
              </div>
            </div>
          ))}
        </div>
        <div className="h-52 rounded-card border border-border bg-surface" />
      </div>
    </div>
  );
}
