import { AiBadge } from "@/components/ui/primitives";

export type TrendPoint = {
  label: string;
  supply: number;
  demand: number;
};

/** Reta de tendência por mínimos quadrados — a linha tracejada do gráfico. */
function linearTrend(values: number[]) {
  const n = values.length;
  if (n < 2) return values;
  const sumX = (n * (n - 1)) / 2;
  const sumY = values.reduce((total, value) => total + value, 0);
  const sumXY = values.reduce((total, value, index) => total + index * value, 0);
  const sumXX = values.reduce((total, _, index) => total + index * index, 0);
  const denominator = n * sumXX - sumX * sumX;
  if (denominator === 0) return values;
  const slope = (n * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / n;
  return values.map((_, index) => Math.max(0, intercept + slope * index));
}

const WIDTH = 720;
const HEIGHT = 260;
const PADDING = { top: 16, right: 16, bottom: 34, left: 34 };

export function TrendsChart({ points }: { points: TrendPoint[] }) {
  const max = Math.max(
    4,
    ...points.map((point) => Math.max(point.supply, point.demand)),
  );
  const innerWidth = WIDTH - PADDING.left - PADDING.right;
  const innerHeight = HEIGHT - PADDING.top - PADDING.bottom;

  const x = (index: number) =>
    PADDING.left +
    (points.length === 1 ? innerWidth / 2 : (index / (points.length - 1)) * innerWidth);
  const y = (value: number) =>
    PADDING.top + innerHeight - (value / max) * innerHeight;

  const path = (values: number[]) =>
    values.map((value, index) => `${index ? "L" : "M"}${x(index)},${y(value)}`).join(" ");

  const supply = points.map((point) => point.supply);
  const demand = points.map((point) => point.demand);
  const ticks = [0, Math.round(max / 2), max];

  return (
    <div>
      <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-fg-muted">
        <AiBadge />
        Relação entre oferta (ingressos anunciados) e demanda (interesses de
        compra) ao longo do tempo. As linhas tracejadas são a tendência
        calculada automaticamente.
      </p>

      <div className="w-full max-w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-[240px] w-full min-w-[480px] sm:h-[260px] sm:min-w-[560px]"
          role="img"
          aria-label="Gráfico de oferta e demanda por dia"
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={PADDING.left}
                x2={WIDTH - PADDING.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="var(--border)"
                strokeWidth="1"
              />
              <text
                x={PADDING.left - 8}
                y={y(tick) + 4}
                textAnchor="end"
                className="fill-[color:var(--fg-subtle)] text-[10px]"
              >
                {tick}
              </text>
            </g>
          ))}

          <path
            d={path(linearTrend(supply))}
            fill="none"
            stroke="var(--info)"
            strokeWidth="1.5"
            strokeDasharray="5 5"
            opacity="0.5"
          />
          <path
            d={path(linearTrend(demand))}
            fill="none"
            stroke="var(--brand)"
            strokeWidth="1.5"
            strokeDasharray="5 5"
            opacity="0.5"
          />

          <path
            d={path(supply)}
            fill="none"
            stroke="var(--info)"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d={path(demand)}
            fill="none"
            stroke="var(--brand)"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {points.map((point, index) => (
            <g key={point.label}>
              <circle cx={x(index)} cy={y(point.supply)} r="3" fill="var(--info)" />
              <circle cx={x(index)} cy={y(point.demand)} r="3" fill="var(--brand)" />
              {index % 2 === 0 && (
                <text
                  x={x(index)}
                  y={HEIGHT - 10}
                  textAnchor="middle"
                  className="fill-[color:var(--fg-subtle)] text-[10px]"
                >
                  {point.label}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>

      <ul className="mt-4 flex flex-wrap gap-5 text-xs text-fg-muted">
        <li className="flex items-center gap-2">
          <span
            className="h-0.5 w-5 rounded"
            style={{ background: "var(--info)" }}
            aria-hidden
          />
          Oferta (ingressos anunciados)
        </li>
        <li className="flex items-center gap-2">
          <span
            className="h-0.5 w-5 rounded"
            style={{ background: "var(--brand)" }}
            aria-hidden
          />
          Demanda (interesses de compra)
        </li>
        <li className="flex items-center gap-2">
          <span
            className="h-0.5 w-5 rounded opacity-50"
            style={{
              backgroundImage:
                "repeating-linear-gradient(to right, var(--fg-muted) 0 4px, transparent 4px 8px)",
            }}
            aria-hidden
          />
          Tendência
        </li>
      </ul>
    </div>
  );
}
