import { resolve } from "node:path";
import { defineConfig } from "vite";

const canonicalUrl = (process.env.SITE_CANONICAL_URL ?? "https://void.telendil.com").replace(/\/+$/, "");
const logLevel = process.env.SITE_LOG_LEVEL ?? "info";
const buildVersion = process.env.GITHUB_SHA?.slice(0, 7) ?? "local";

export default defineConfig({
  base: "/",
  publicDir: false,
  define: {
    __VOID_CANONICAL_URL__: JSON.stringify(canonicalUrl),
    __VOID_LOG_LEVEL__: JSON.stringify(logLevel),
    __VOID_BUILD_VERSION__: JSON.stringify(buildVersion),
  },
  build: {
    outDir: resolve(import.meta.dirname, "dist"),
    emptyOutDir: false,
    target: "es2022",
    minify: "esbuild",
    cssMinify: true,
    sourcemap: false,
    modulePreload: false,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "src/main.ts"),
      },
      output: {
        entryFileNames: "assets/[name]-[hash].js",
        chunkFileNames(chunkInfo) {
          if (chunkInfo.name === "Stage") {
            return "assets/canvas-stage-[hash].js";
          }
          return "assets/[name]-[hash].js";
        },
        assetFileNames: "assets/[name]-[hash][extname]",
        manualChunks(id) {
          if (id.includes("vite/preload-helper")) {
            return "preload-helper";
          }
          if (id.includes("node_modules/pixi.js") || id.includes("node_modules/@pixi")) {
            return "pixi-vendor";
          }
          return undefined;
        },
      },
    },
  },
});
