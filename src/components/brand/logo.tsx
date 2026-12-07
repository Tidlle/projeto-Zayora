import { cn } from "@/lib/utils";

/** Marca do Zayora: losango de fita com o Z entrelaçado, em gradiente. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      role="img"
      aria-label="Zayora"
      className={cn("block h-8 w-8 shrink-0", className)}
    >
      <defs>
        <linearGradient id="zy-mark" x1="8%" y1="10%" x2="92%" y2="90%">
          <stop offset="0%" stopColor="#e8459b" />
          <stop offset="34%" stopColor="#a855f7" />
          <stop offset="68%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
      </defs>
      <g transform="rotate(45 32 32)">
        <rect
          x="12"
          y="12"
          width="40"
          height="40"
          rx="13"
          fill="none"
          stroke="url(#zy-mark)"
          strokeWidth="6"
        />
      </g>
      <path
        d="M22 25h20l-20 14h20"
        fill="none"
        stroke="url(#zy-mark)"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M50 8.5l1.5 4.2 4.2 1.5-4.2 1.5L50 20l-1.5-4.3-4.2-1.5 4.2-1.5z"
        fill="#e8459b"
      />
    </svg>
  );
}

export function Logo({
  className,
  showWordmark = true,
}: {
  className?: string;
  showWordmark?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 leading-none", className)}>
      <LogoMark />
      {showWordmark && (
        <span className="font-display text-base font-semibold leading-none tracking-[0.16em] text-fg translate-y-[0.5px] sm:text-xl sm:tracking-[0.18em]">
          ZAYORA
        </span>
      )}
    </span>
  );
}
