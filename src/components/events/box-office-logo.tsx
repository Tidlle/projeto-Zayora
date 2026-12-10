import { cn } from "@/lib/utils";

type BrandStyle = {
  bg: string;
  mark: React.ReactNode;
  wordmark: string;
  wordmarkClass: string;
};

function getBrand(slug: string, name: string): BrandStyle {
  switch (slug) {
    case "ingresse":
      return {
        bg: "bg-gradient-to-br from-[#ff2b55] to-[#ff6b3d] text-white",
        wordmark: "ingresse",
        wordmarkClass: "lowercase tracking-tight font-bold",
        mark: (
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
            <circle cx="12" cy="6.5" r="2.2" fill="currentColor" />
            <rect
              x="9.8"
              y="10.2"
              width="4.4"
              height="9"
              rx="2.2"
              fill="currentColor"
            />
          </svg>
        ),
      };
    case "ticketmaster":
      return {
        bg: "bg-[#026cdf] text-white",
        wordmark: "ticketmaster",
        wordmarkClass: "lowercase italic tracking-tight font-bold",
        mark: (
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
            <path
              d="M13.5 4.5v3.8h3v2.8h-3v5.1c0 1.1.5 1.7 1.6 1.7.5 0 1-.1 1.4-.3v2.7c-.6.2-1.4.4-2.3.4-2.6 0-4-1.4-4-4.1v-5.5H8V8.3h2.2V5.4l3.3-.9z"
              fill="currentColor"
            />
          </svg>
        ),
      };
    case "sympla":
      return {
        bg: "bg-gradient-to-br from-[#0097ff] to-[#0066cc] text-white",
        wordmark: "Sympla",
        wordmarkClass: "tracking-tight font-bold",
        mark: (
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
            <path
              d="M16.8 8.3c-.6-.9-1.8-1.5-3.6-1.5-2.1 0-3.5.9-3.5 2.2 0 1.3 1.2 1.8 3.6 2.2 3.2.5 5.2 1.5 5.2 4.1 0 2.8-2.4 4.5-5.8 4.5-2.9 0-5.1-1.1-6.2-3l2.4-1.6c.7 1.2 2 1.9 3.8 1.9 1.7 0 2.8-.7 2.8-1.8 0-1.1-1-1.6-3.3-2-3.4-.6-5.5-1.6-5.5-4.2 0-2.6 2.3-4.6 5.9-4.6 2.6 0 4.6.9 5.7 2.5l-1.5 1.3z"
              fill="currentColor"
            />
          </svg>
        ),
      };
    case "shotgun":
      return {
        bg: "bg-[#111318] text-[#d4ff00] ring-1 ring-white/15",
        wordmark: "SHOTGUN",
        wordmarkClass: "uppercase tracking-[0.08em] font-extrabold",
        mark: (
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
            <path
              d="M13.5 3L5.5 13.5h5.8L10 21l8.5-11h-5.8L13.5 3z"
              fill="currentColor"
            />
          </svg>
        ),
      };
    case "eventim":
      return {
        bg: "bg-gradient-to-br from-[#003b7e] to-[#005bb5] text-white",
        wordmark: "EVENTIM",
        wordmarkClass: "uppercase tracking-[0.1em] font-bold",
        mark: (
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
            <path
              d="M5 6.5h13v3H8.5v2h7.8v2.8H8.5v2.2H18v3H5v-13z"
              fill="currentColor"
            />
            <circle cx="19" cy="6.5" r="2" fill="#f5a623" />
          </svg>
        ),
      };
    case "guiche-web":
      return {
        bg: "bg-gradient-to-br from-[#0ea5a4] to-[#047857] text-white",
        wordmark: "Guichê Web",
        wordmarkClass: "tracking-tight font-bold",
        mark: (
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
            <path
              d="M4 7.5A2.5 2.5 0 016.5 5h11A2.5 2.5 0 0120 7.5v2.1a2.4 2.4 0 000 4.8v2.1a2.5 2.5 0 01-2.5 2.5h-11A2.5 2.5 0 014 16.5v-2.1a2.4 2.4 0 000-4.8V7.5z"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="M9 12h6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        ),
      };
    default:
      return {
        bg: "bg-surface-hover text-fg",
        wordmark: name,
        wordmarkClass: "font-semibold",
        mark: (
          <span className="font-display text-sm font-bold">
            {name.slice(0, 2).toUpperCase()}
          </span>
        ),
      };
  }
}

export function BoxOfficeLogo({
  slug,
  name,
  size = "md",
  className,
}: {
  slug: string;
  name: string;
  size?: "md" | "lg";
  className?: string;
}) {
  const brand = getBrand(slug, name);

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-xl shadow-soft",
          size === "lg" ? "h-11 w-11" : "h-9 w-9",
          brand.bg,
        )}
      >
        {brand.mark}
      </span>
      <span
        className={cn(
          "font-display text-fg",
          size === "lg" ? "text-2xl sm:text-3xl" : "text-lg",
          brand.wordmarkClass,
        )}
      >
        {brand.wordmark}
      </span>
    </div>
  );
}
