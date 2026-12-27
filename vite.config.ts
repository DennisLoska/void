import { resolve } from "node:path";
import { defineConfig } from "vite";

const canonicalUrl = (process.env.SITE_CANONICAL_URL ?? "https://dennisloska.com").replace(/\/+$/, "");
const logLevel = process.env.SITE_LOG_LEVEL ?? "info";
const buildVersion = process.env.GITHUB_SHA?.slice(0, 7) ?? "local";

export default defineConfig({
  base: "/",
  publicDir: false,
  define: {
    __LOSKA_CANONICAL_URL__: JSON.stringify(canonicalUrl),
    __LOSKA_LOG_LEVEL__: JSON.stringify(logLevel),
    __LOSKA_BUILD_VERSION__: JSON.stringify(buildVersion),
  },
  build: {
    outDir: resolve(import.meta.dirname, "dist"),
    emptyOutDir: false,
    target: "es2022",
    minify: "esbuild",
    cssMinify: true,
    sourcemap: false,
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "src/main.ts"),
      },
      output: {
        entryFileNames: "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
        manualChunks(id) {
          if (id.includes("node_modules/pixi.js") || id.includes("node_modules/@pixi")) {
            return "pixi-vendor";
          }
          if (id.includes("/src/canvas/")) {
            return "canvas-stage";
          }
          return undefined;
        },
      },
    },
  },
});
