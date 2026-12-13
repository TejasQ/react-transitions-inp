// Draws React's Scheduler tracks and the browser's input events from a trace as an HTML page with an SVG.
// Usage: node scripts/track-figure.mjs <trace.json> <fromMs> <toMs> <out.html>
import { readFileSync, writeFileSync } from "node:fs";

const [file, from, to, out] = process.argv.slice(2);
const { traceEvents } = JSON.parse(readFileSync(file, "utf8"));
const main = traceEvents.find((e) => e.name === "thread_name" && e.args?.name === "CrRendererMain");
const react = traceEvents
  .filter((e) => e.name === "TimeStamp" && ["Blocking", "Transition"].includes(e.args?.data?.track))
  .map((e) => ({ lane: e.args.data.track, name: e.args.data.name, start: e.args.data.start, end: e.args.data.end }))
  .filter((s) => s.end > s.start);
const browser = traceEvents
  .filter((e) => e.pid === main.pid && e.tid === main.tid && e.name === "EventDispatch" && ["keypress", "input"].includes(e.args?.data?.type))
  .map((e) => ({ lane: "Browser events", name: e.args.data.type, start: e.ts, end: e.ts + e.dur }));
const all = [...react, ...browser];
const t0 = Math.min(...[...react, ...browser].map((s) => s.start));
const spans = all
  .map((s) => ({ ...s, a: (s.start - t0) / 1000, b: (s.end - t0) / 1000 }))
  .filter((s) => s.b >= Number(from) && s.a <= Number(to));

const lanes = ["Browser events", "Blocking", "Transition"];
const laneLabel = { "Browser events": "Browser: event dispatch", Blocking: "React: Blocking track", Transition: "React: Transition track" };
const color = (s) =>
  s.lane === "Browser events" ? "#6b7280"
  : /Commit/.test(s.name) ? "#b91c1c"
  : /Remaining Effects/.test(s.name) ? "#d97706"
  : /Interrupted/.test(s.name) ? "#9ca3af"
  : /Render/.test(s.name) ? "#2563eb"
  : /Blocked|Waiting/.test(s.name) ? "#e5e7eb"
  : "#93c5fd";
const W = 1400, left = 200, lh = 64, top = 40;
const x = (ms) => left + ((ms - from) / (to - from)) * (W - left - 50);
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${top + lanes.length * lh + 40}" font-family="system-ui, sans-serif" font-size="13">`;
svg += `<rect width="100%" height="100%" fill="#fff"/>`;
for (let ms = 0; ms <= to - from; ms += 100) {
  svg += `<line x1="${x(Number(from) + ms)}" x2="${x(Number(from) + ms)}" y1="${top}" y2="${top + lanes.length * lh}" stroke="#eee"/>`;
  svg += `<text x="${x(Number(from) + ms)}" y="${top + lanes.length * lh + 22}" fill="#555" text-anchor="middle">${ms} ms</text>`;
}
lanes.forEach((l, i) => {
  svg += `<text x="10" y="${top + i * lh + 30}" fill="#111">${laneLabel[l]}</text>`;
  svg += `<line x1="${left}" x2="${W - 50}" y1="${top + i * lh + 46}" y2="${top + i * lh + 46}" stroke="#eee"/>`;
});
for (const s of spans) {
  const i = lanes.indexOf(s.lane);
  const a = x(Math.max(s.a, from)), b = x(Math.min(s.b, to));
  const w = Math.max(b - a, 1.5);
  svg += `<rect x="${a}" y="${top + i * lh + 12}" width="${w}" height="30" rx="3" fill="${color(s)}"><title>${s.name} ${(s.b - s.a).toFixed(1)} ms</title></rect>`;
  const full = `${s.name} ${Math.round(s.b - s.a)} ms`;
  const label = w > full.length * 7.2 + 8 ? full : w > s.name.length * 7.2 + 8 ? s.name : w > 52 ? `${Math.round(s.b - s.a)} ms` : "";
  if (label) svg += `<text x="${a + 5}" y="${top + i * lh + 31}" fill="${/Blocked|Waiting|Interrupted|Event|input|keypress/.test(s.name) && s.lane !== "Browser events" ? "#111" : "#fff"}">${label}</text>`;
}
svg += `<text x="10" y="22" fill="#111" font-weight="600">2 keystrokes in the DOM bound list with startTransition (React 19.3.1 profiling build, 4× CPU slowdown)</text>`;
svg += `</svg>`;
writeFileSync(out, `<!doctype html><html><body style="margin:0">${svg}</body></html>`);
console.log("wrote", out);
