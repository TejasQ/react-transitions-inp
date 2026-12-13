// Main-thread time by kind in a trace, and what ran inside the longest input events.
import { readFileSync } from "node:fs";

const { traceEvents } = JSON.parse(readFileSync(process.argv[2], "utf8"));
const main = traceEvents.find((e) => e.name === "thread_name" && e.args?.name === "CrRendererMain");
const evs = traceEvents.filter((e) => e.pid === main.pid && e.tid === main.tid && e.ph === "X" && e.dur);
const kinds = {
  script: ["EventDispatch", "FunctionCall", "TimerFire", "RunMicrotasks", "EvaluateScript", "v8.callFunction"],
  style: ["UpdateLayoutTree", "RecalculateStyles"],
  layout: ["Layout"],
  paint: ["PrePaint", "Paint", "Layerize", "UpdateLayer", "Commit"],
  gc: ["MajorGC", "MinorGC", "V8.GC_MARK_COMPACTOR", "V8.GC_SCAVENGER", "BlinkGC.AtomicPhase", "V8.GCFinalizeMC"],
};
const kindOf = (n) => Object.entries(kinds).find(([, names]) => names.includes(n))?.[0];
// Count each kind once: skip an event nested in one of the same kind.
const totals = {};
const openUntil = {};
for (const e of evs.sort((a, b) => a.ts - b.ts)) {
  const k = kindOf(e.name);
  if (!k) continue;
  if ((openUntil[k] ?? 0) > e.ts) continue;
  openUntil[k] = e.ts + e.dur;
  totals[k] = (totals[k] ?? 0) + e.dur / 1000;
}
console.log(process.argv[2]);
console.log(Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, Math.round(v)])));

const inputs = evs.filter((e) => e.name === "EventDispatch" && e.args?.data?.type === "input" && e.dur > 50_000);
for (const ev of inputs) {
  const inside = evs.filter((e) => e !== ev && e.ts >= ev.ts && e.ts + e.dur <= ev.ts + ev.dur);
  const by = {};
  for (const e of inside) by[e.name] = (by[e.name] ?? 0) + e.dur / 1000;
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([n, d]) => `${n} ${Math.round(d)}`);
  console.log(`input event ${Math.round(ev.dur / 1000)} ms:`, top.join(", "));
}
