// Everything the measuring script reads lives on window.__perf.
export const perf = { events: [], loafs: [], commits: [], keys: [] };
window.__perf = perf;

new PerformanceObserver((list) => {
  for (const e of list.getEntries()) {
    perf.events.push({
      name: e.name,
      interactionId: e.interactionId,
      startTime: e.startTime,
      processingStart: e.processingStart,
      processingEnd: e.processingEnd,
      duration: e.duration,
    });
  }
}).observe({ type: "event", durationThreshold: 16, buffered: true });

new PerformanceObserver((list) => {
  for (const e of list.getEntries()) {
    perf.loafs.push({
      startTime: e.startTime,
      duration: e.duration,
      blockingDuration: e.blockingDuration,
      renderStart: e.renderStart,
      styleAndLayoutStart: e.styleAndLayoutStart,
      scripts: e.scripts.map((s) => ({
        invoker: s.invoker,
        invokerType: s.invokerType,
        duration: s.duration,
        forcedStyleAndLayoutDuration: s.forcedStyleAndLayoutDuration,
      })),
    });
  }
}).observe({ type: "long-animation-frame", buffered: true });

addEventListener("keydown", (e) => perf.keys.push({ key: e.key, t: e.timeStamp }), true);
