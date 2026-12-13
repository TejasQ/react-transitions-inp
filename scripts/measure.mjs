// Types a query into each mode in headless Chrome and records what the page saw.
// Usage: node scripts/measure.mjs [--runs 10] [--cpu 4] [--trace]
// Needs `npm run build && npm run preview` serving on :4173.
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
};
const RUNS = Number(arg("runs", 10));
const CPU = Number(arg("cpu", 4));
const TRACE = process.argv.includes("--trace");
const QUERY = arg("query", "render 1");
const GAP = Number(arg("gap", 120)); // ms between keystrokes
const MODES = (arg("modes", "urgent,transition,deferred")).split(",");
const BASE = arg("base", "http://localhost:4173/");
const EXTRA = arg("params", "");

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = 9300 + Math.floor(Math.random() * 600);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  "--headless=new",
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), "rti-"))}`,
  "--no-first-run",
  "--window-size=1280,900",
], { stdio: "ignore" });

let version;
for (let i = 0; i < 50 && !version; i++) {
  await sleep(200);
  version = await fetch(`http://127.0.0.1:${PORT}/json/version`).then((r) => r.json()).catch(() => null);
}

async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let id = 0;
  const pending = new Map();
  const listeners = new Map();
  ws.addEventListener("message", ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) {
      for (const fn of listeners.get(msg.method) ?? []) fn(msg.params);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      pending.set(++id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const on = (method, fn) => listeners.set(method, [...(listeners.get(method) ?? []), fn]);
  return { send, on, close: () => ws.close() };
}

const tab = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" }).then((r) => r.json());
const cdp = await connect(tab.webSocketDebuggerUrl);
await cdp.send("Page.enable");
await cdp.send("Runtime.enable");

const evaluate = async (expression) =>
  (await cdp.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;

async function type(text) {
  for (const ch of text) {
    const code = ch === " " ? "Space" : /\d/.test(ch) ? `Digit${ch}` : `Key${ch.toUpperCase()}`;
    await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: ch, code, text: ch });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: ch, code });
    await sleep(GAP);
  }
}

async function traceOnce(file) {
  const chunks = [];
  cdp.on("Tracing.dataCollected", ({ value }) => chunks.push(...value));
  const done = new Promise((r) => cdp.on("Tracing.tracingComplete", r));
  await cdp.send("Tracing.start", {
    traceConfig: {
      includedCategories: [
        "devtools.timeline", "disabled-by-default-devtools.timeline", "blink.user_timing",
        "v8.execute", "latencyInfo", "disabled-by-default-devtools.timeline.frame", "loading",
      ],
    },
    transferMode: "ReportEvents",
  });
  return async () => {
    await cdp.send("Tracing.end");
    await done;
    writeFileSync(file, JSON.stringify({ traceEvents: chunks }));
  };
}

const results = [];
mkdirSync("results", { recursive: true });
for (let run = 0; run < RUNS; run++) {
  // Interleave modes so drift on the machine hits every mode equally.
  for (const mode of MODES) {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await cdp.send("Page.navigate", { url: `${BASE}?mode=${mode}${EXTRA ? `&${EXTRA}` : ""}` });
    await sleep(1500);
    await evaluate(`document.getElementById("q").focus()`);
    await evaluate(`(__perf.events.length = 0, __perf.loafs.length = 0, __perf.commits.length = 0, __perf.keys.length = 0, __perf.t0 = performance.now())`);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
    const stop = TRACE && run === 0 ? await traceOnce(`results/trace-${mode}.json`) : null;
    await type(QUERY);
    await sleep(2500);
    if (stop) await stop();
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    const perf = await evaluate(`JSON.parse(JSON.stringify({...__perf, value: document.getElementById("q").value, rows: document.querySelectorAll("li").length}))`);
    results.push({ run, mode, ...perf });
    process.stdout.write(`${mode}:${run} `);
  }
}
console.log();
const out = `results/raw-cpu${CPU}-gap${GAP}${EXTRA ? "-" + EXTRA.replace(/[=&]/g, "") : ""}.json`;
writeFileSync(out, JSON.stringify({ CPU, GAP, QUERY, EXTRA, results }, null, 1));
console.log("wrote", out);
cdp.close();
chrome.kill();
