import {
  Profiler,
  memo,
  startTransition,
  useDeferredValue,
  useState,
} from "react";
import { perf } from "./observe.js";

const params = new URLSearchParams(location.search);
const MODE = params.get("mode") ?? "urgent"; // urgent | transition | deferred
const ITEMS = Number(params.get("items") ?? 3000);
const WORK = Number(params.get("work") ?? 0.1); // ms of CPU per row, before throttling
const CELLS = Number(params.get("cells") ?? 0); // extra DOM nodes per row
const DIM = params.get("dim") === "1"; // fade the list while it is stale
const CAP = Number(params.get("cap") ?? Infinity); // most rows ever mounted

const words = ["paint", "layout", "fiber", "commit", "render", "frame", "input", "yield"];
const data = Array.from({ length: ITEMS }, (_, i) => `${words[i % 8]} ${words[(i * 7) % 8]} ${i}`);

function burn(ms) {
  const end = performance.now() + ms;
  while (performance.now() < end) {}
}

function Row({ text }) {
  burn(WORK);
  if (!CELLS) return <li>{text}</li>;
  return (
    <li>
      {text}
      {Array.from({ length: CELLS }, (_, i) => (
        <span key={i}> {i}</span>
      ))}
    </li>
  );
}

const List = memo(function List({ query }) {
  const rows = data.filter((d) => d.includes(query.trim())).slice(0, CAP);
  return (
    <ul>
      {rows.map((text) => (
        <Row key={text} text={text} />
      ))}
    </ul>
  );
});

function onRender(id, phase, actualDuration, baseDuration, startTime, commitTime) {
  perf.commits.push({ id, phase, actualDuration, startTime, commitTime });
}

export function App() {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  // MODE never changes while the page is open, so this hook is called consistently.
  const deferred = MODE === "deferred" ? useDeferredValue(query) : query;

  function onChange(e) {
    const value = e.target.value;
    if (MODE === "urgent") {
      setInput(value);
      setQuery(value);
    } else if (MODE === "transition") {
      setInput(value);
      startTransition(() => setQuery(value));
    } else {
      setInput(value);
      setQuery(value);
    }
  }

  const listQuery = MODE === "deferred" ? deferred : query;
  return (
    <>
      <p>
        mode: <b id="mode">{MODE}</b>, {ITEMS} rows, {WORK} ms per row
      </p>
      <input id="q" value={input} onChange={onChange} placeholder="Filter" autoFocus />
      <div className={DIM && listQuery !== input ? "stale" : undefined}>
        <Profiler id="list" onRender={onRender}>
          <List query={listQuery} />
        </Profiler>
      </div>
    </>
  );
}
