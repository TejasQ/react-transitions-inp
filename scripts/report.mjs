// Summarizes a results/raw-*.json file: INP, its phases, LoAFs and React commits per mode.
import { readFileSync } from "node:fs";

const { CPU, GAP, QUERY, results } = JSON.parse(readFileSync(process.argv[2], "utf8"));
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN;
};
const r = (n) => Math.round(n);

function inp(events) {
  // One interaction is every entry sharing an interactionId (keydown, keypress).
  // Its latency is the longest entry; its phases span all of its entries.
  const groups = new Map();
  for (const e of events) {
    if (!e.interactionId) continue;
    groups.set(e.interactionId, [...(groups.get(e.interactionId) ?? []), e]);
  }
  const all = [...groups.values()].map((es) => {
    const start = Math.min(...es.map((e) => e.startTime));
    const duration = Math.max(...es.map((e) => e.duration));
    const pStart = Math.min(...es.map((e) => e.processingStart));
    const pEnd = Math.max(...es.map((e) => e.processingEnd));
    return { duration, processingStart: pStart, processingEnd: pEnd, startTime: start };
  });
  // Fewer than 50 interactions, so INP is the worst one.
  const worst = [...all].sort((a, b) => b.duration - a.duration)[0];
  return { worst, count: all.length, all, worstIndex: all.indexOf(worst) };
}

const rows = [];
for (const mode of [...new Set(results.map((x) => x.mode))]) {
  const runs = results.filter((x) => x.mode === mode);
  const per = runs.map((x) => {
    const { worst, all, worstIndex } = inp(x.events);
    const lastKey = x.keys.at(-1)?.t ?? 0;
    const lastCommit = x.commits.filter((c) => c.phase !== "mount").at(-1);
    return {
      inp: worst?.duration ?? 0,
      worstIndex,
      inputDelay: worst ? worst.processingStart - worst.startTime : 0,
      processing: worst ? worst.processingEnd - worst.processingStart : 0,
      presentation: worst ? worst.startTime + worst.duration - worst.processingEnd : 0,
      medianInteraction: median(all.map((e) => e.duration)),
      loafCount: x.loafs.length,
      loafBlocking: x.loafs.reduce((a, l) => a + l.blockingDuration, 0),
      loafStyleLayout: x.loafs.reduce((a, l) => a + (l.styleAndLayoutStart ? l.startTime + l.duration - l.styleAndLayoutStart : 0), 0),
      loafScript: x.loafs.reduce((a, l) => a + l.scripts.reduce((b, s) => b + s.duration, 0), 0),
      commits: x.commits.filter((c) => c.phase !== "mount").length,
      renderMs: x.commits.filter((c) => c.phase !== "mount").reduce((a, c) => a + c.actualDuration, 0),
      settle: lastCommit ? lastCommit.commitTime - lastKey : NaN,
      ok: x.value === QUERY,
      rows: x.rows,
    };
  });
  const m = (k) => r(median(per.map((p) => p[k])));
  const q = (k, f) => {
    const s = per.map((p) => p[k]).sort((a, b) => a - b);
    return r(s[Math.floor(f * (s.length - 1))]);
  };
  rows.push({
    mode, runs: runs.length, INP: m("inp"), "INP p25-p75": `${q("inp", 0.25)}-${q("inp", 0.75)}`,
    "worst key (1-based)": [...new Set(per.map((p) => p.worstIndex + 1))].join(","), "input delay": m("inputDelay"), processing: m("processing"),
    presentation: m("presentation"), "median keystroke": m("medianInteraction"),
    LoAFs: m("loafCount"), "LoAF blocking": m("loafBlocking"), "LoAF script": m("loafScript"),
    "LoAF style+layout": m("loafStyleLayout"), commits: m("commits"), "React render": m("renderMs"),
    "last key to last commit": m("settle"), rowsShown: m("rows"), allTyped: per.every((p) => p.ok),
  });
}
console.log(`CPU ${CPU}x, ${GAP} ms between keys, query "${QUERY}", medians in ms`);
console.table(rows);
