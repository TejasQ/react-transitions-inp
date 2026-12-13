# Transitions and INP: a React 19 experiment

The code behind my [Web Performance Calendar](https://calendar.perfplanet.com/) article on what `startTransition` and `useDeferredValue` do (and don't do) for Interaction to Next Paint.

One page, a text input above a filtered list, in 3 modes picked by the URL:

- `?mode=urgent`: the input and the list update together, in one urgent render.
- `?mode=transition`: the input updates urgently and the list update is wrapped in `startTransition`.
- `?mode=deferred`: the list reads the query through `useDeferredValue`.

More URL parameters shape the list: `items` (rows, default 3000), `work` (ms of CPU each row burns while rendering, default 0.1), `cells` (extra DOM nodes per row, default 0), `cap` (most rows ever mounted) and `dim=1` (fade the list while it's stale).

`scripts/measure.mjs` opens headless Chrome, slows the CPU 4×, types `render 1` with 120 ms between keys, and saves what the page recorded: Event Timing entries, Long Animation Frames and React `<Profiler>` commits. `scripts/report.mjs` turns that into medians per mode. `scripts/react-tracks.mjs` prints React's own Scheduler tracks out of a trace.

```sh
npm install
npm run build && npm run preview                       # profiling build on :4173
PROFILE=0 npx vite build && PROFILE=0 npx vite preview --port 4174   # plain production build
RUNS=20 ./scripts/all.sh
node scripts/report.mjs results/raw-cpu4-gap120-scenariocpubuildprod.json
node scripts/react-tracks.mjs results/traces-dom/trace-transition.json
node scripts/trace-summary.mjs results/traces-cpu/trace-transition.json
```

`results/` holds the raw runs the article quotes, and the Chrome traces from the profiling build (open them in the Performance panel of Chrome DevTools to see React's tracks). `figures/` has the 2 images in the article, drawn by `scripts/inp-chart.mjs` and `scripts/track-figure.mjs`.

Measured on Chrome 158, React 19.3.1, an Apple M1 Pro, 4× CPU slowdown, 120 ms between keys.
