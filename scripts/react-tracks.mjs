// Prints React's own Scheduler track spans (React 19.2+ profiling builds) next to long input events.
import { readFileSync } from "node:fs";

const [file, from = 0, to = Infinity] = process.argv.slice(2);
const { traceEvents } = JSON.parse(readFileSync(file, "utf8"));
const spans = traceEvents
  .filter((e) => e.name === "TimeStamp" && e.args?.data?.track && e.args.data.start !== e.args.data.end)
  .map((e) => ({ track: e.args.data.track, name: e.args.data.name, start: e.args.data.start, end: e.args.data.end }))
  .filter((s) => ["Blocking", "Transition"].includes(s.track));
const main = traceEvents.find((e) => e.name === "thread_name" && e.args?.name === "CrRendererMain");
const inputs = traceEvents
  .filter((e) => e.pid === main.pid && e.tid === main.tid && e.name === "EventDispatch" && ["keypress", "input"].includes(e.args?.data?.type))
  .map((e) => ({ track: "Browser", name: `${e.args.data.type} event`, start: e.ts, end: e.ts + e.dur }));
const all = [...spans, ...inputs].sort((a, b) => a.start - b.start);
const t0 = all[0].start;
for (const s of all) {
  const at = (s.start - t0) / 1000;
  if (at < from || at > to) continue;
  console.log(`${at.toFixed(1).padStart(8)} ms  ${((s.end - s.start) / 1000).toFixed(1).padStart(6)} ms  ${s.track.padEnd(10)} ${s.name}`);
}
