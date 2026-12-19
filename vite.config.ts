import { defineConfig } from "vite";

// The game has one entry and no split chunks. Exclude Vite's fetch-based
// modulepreload polyfill so the same production bundle works from disk.
export default defineConfig({ build: { modulePreload: false } });
