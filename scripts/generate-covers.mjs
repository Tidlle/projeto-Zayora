/**
 * Gera as capas dos eventos como SVG locais.
 * Rodar: node scripts/generate-covers.mjs
 * Local em vez de remoto para o projeto funcionar sem internet.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const palettes = [
  ["#e8459b", "#7c3aed", "#1e1b4b"],
  ["#3b82f6", "#22d3ee", "#0b2545"],
  ["#a855f7", "#3b82f6", "#111827"],
  ["#34d399", "#3b82f6", "#062e2b"],
  ["#f59e0b", "#e8459b", "#2a0a2e"],
  ["#22d3ee", "#a855f7", "#111132"],
  ["#e8459b", "#f59e0b", "#2b0b1f"],
  ["#6366f1", "#34d399", "#0f172a"],
];

function cover([from, via, base], seed) {
  const blobs = Array.from({ length: 5 }, (_, index) => {
    const angle = ((seed * 47 + index * 71) % 360) * (Math.PI / 180);
    const cx = 600 + Math.cos(angle) * (180 + index * 60);
    const cy = 340 + Math.sin(angle) * (120 + index * 30);
    const r = 120 + ((seed * 13 + index * 37) % 140);
    const fill = [from, via, "#ffffff"][index % 3];
    const opacity = (0.1 + (index % 3) * 0.06).toFixed(2);
    return `<circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="${r}" fill="${fill}" opacity="${opacity}"/>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${from}"/>
      <stop offset="55%" stop-color="${via}"/>
      <stop offset="100%" stop-color="${base}"/>
    </linearGradient>
    <filter id="blur"><feGaussianBlur stdDeviation="60"/></filter>
  </defs>
  <rect width="1200" height="675" fill="${base}"/>
  <rect width="1200" height="675" fill="url(#g)" opacity="0.85"/>
  <g filter="url(#blur)">${blobs}</g>
  <rect width="1200" height="675" fill="url(#g)" opacity="0.15"/>
</svg>
`;
}

const dir = join(process.cwd(), "public", "capas");
await mkdir(dir, { recursive: true });

await Promise.all(
  palettes.map((palette, index) =>
    writeFile(
      join(dir, `${String(index + 1).padStart(2, "0")}.svg`),
      cover(palette, index + 1),
      "utf8",
    ),
  ),
);

console.log(`${palettes.length} capas geradas em public/capas`);
