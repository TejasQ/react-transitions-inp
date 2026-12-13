// Draws the INP medians from the article as grouped bars, as an HTML page with an SVG.
import { writeFileSync } from "node:fs";
const groups = [
  ["CPU bound list", 784, 24],
  ["DOM bound list", 520, 408],
  ["DOM bound list, 200 rows mounted", 64, 24],
];
const W = 1100, left = 280, max = 800, bh = 26, gap = 22, top = 70;
const x = (v) => ((W - left - 120) * v) / max;
let y = top;
let svg = "";
for (const [label, urgent, transition] of groups) {
  svg += `<text x="16" y="${y + bh + 4}" font-weight="600">${label}</text>`;
  for (const [name, v, fill] of [["urgent", urgent, "#6b7280"], ["startTransition", transition, "#2563eb"]]) {
    svg += `<rect x="${left}" y="${y}" width="${Math.max(x(v), 2)}" height="${bh}" rx="3" fill="${fill}"/>`;
    svg += `<text x="${left + Math.max(x(v), 2) + 8}" y="${y + 18}" stroke="#fff" stroke-width="5" paint-order="stroke">${name}: ${v} ms</text>`;
    y += bh + 4;
  }
  y += gap;
}
const good = left + x(200);
svg = `<line x1="${good}" x2="${good}" y1="${top - 10}" y2="${y - gap + 4}" stroke="#16a34a" stroke-dasharray="4 4"/>` + svg;
svg += `<text x="${good + 6}" y="${top - 14}" fill="#16a34a">200 ms, web.dev's "good" INP</text>`;
const H = y + 10;
const out = `<!doctype html><html><body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="system-ui, sans-serif" font-size="15"><rect width="100%" height="100%" fill="#fff"/><text x="16" y="30" font-size="17" font-weight="600">INP, median of 20 runs (React 19.3.1 production build, Chrome 158, 4× CPU slowdown)</text>${svg}</svg></body></html>`;
writeFileSync(process.argv[2], out);
console.log(H);
