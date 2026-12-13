import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// PROFILE=0 builds plain production React into dist-prod. Otherwise the
// profiling build of react-dom keeps <Profiler> timings and React's
// Performance tracks in production.
const profile = process.env.PROFILE !== "0";

export default defineConfig({
  plugins: [react()],
  build: { outDir: profile ? "dist" : "dist-prod" },
  resolve: {
    alias: profile ? { "react-dom/client": "react-dom/profiling" } : {},
  },
});
