#!/bin/sh
# The runs behind the article. Needs `npm run preview` (profiling build) on :4173
# and `PROFILE=0 npx vite preview --port 4174` (plain production build) on :4174.
set -e
RUNS=${RUNS:-20}
node scripts/measure.mjs --runs $RUNS --base http://localhost:4174/ --params "scenario=cpu&build=prod"
node scripts/measure.mjs --runs $RUNS --base http://localhost:4174/ --params "scenario=dom&work=0&items=6000&cells=8&build=prod"
node scripts/measure.mjs --runs $RUNS --base http://localhost:4174/ --params "scenario=domcap&work=0&items=6000&cells=8&cap=200&build=prod"
node scripts/measure.mjs --runs 5 --trace --params "scenario=dom&work=0&items=6000&cells=8&build=profiling"
mkdir -p results/traces-dom && mv results/trace-*.json results/traces-dom/
node scripts/measure.mjs --runs 5 --trace --params "scenario=cpu&build=profiling"
mkdir -p results/traces-cpu && mv results/trace-*.json results/traces-cpu/
