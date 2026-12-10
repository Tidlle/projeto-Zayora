export default function RootLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando página"
      className="mx-auto max-w-7xl animate-pulse space-y-8 px-4 py-10 sm:px-6"
    >
      <div className="space-y-3">
        <div className="h-4 w-32 rounded-pill bg-surface-hover" />
        <div className="h-9 w-2/3 max-w-md rounded-xl bg-surface" />
        <div className="h-4 w-full max-w-xl rounded-lg bg-surface-hover" />
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="overflow-hidden rounded-card border border-border bg-surface"
          >
            <div className="aspect-[16/10] bg-surface-hover" />
            <div className="space-y-2.5 p-4">
              <div className="h-3 w-24 rounded bg-surface-hover" />
              <div className="h-5 w-4/5 rounded bg-surface-hover" />
              <div className="h-3 w-1/2 rounded bg-surface-hover" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
