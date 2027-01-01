# loska Architecture

`loska` is a zero-backend static website for `dennisloska.com` and `loska.dev`. Every page, style, script, font, and vector asset builds ahead of time into `dist/` (and packages into `.cloudflare/output/v1` for Cloudflare Pages / Workers Assets) with zero runtime server dependencies, cookies, or third-party trackers.

## 12-Factor Separation of Concerns

Each layer owns a single responsibility and respects strict unidirectional dependencies:

| Layer | Directory | Responsibility | Runtime Constraints |
| --- | --- | --- | --- |
| Config | `config/` | Canonical domains, author profile, budgets, Cloudflare headers/redirects (`SiteConfig`, `CloudflareConfig`) | Zero DOM, zero `node:`/`bun:` imports |
| Assets | `assets/` | Self-hosted SIL OFL fonts, bespoke SVG icons, layered stylesheets | Static files only |
| Data | `data/` | Typed content stores (`ProfileData`, `CuriositiesData`, `LadderData`, `WorldsData`) | Pure data, immutable exports |
| Domain | `src/domain/` | Pure business logic (`Seo`, `Ascent`, `Atmosphere`) | Zero DOM, zero PixiJS, zero `node:`/`bun:` |
| Core | `src/core/` | Runtime configuration (`Config`), single console sink (`Logger`), local state (`Store`), local-only perf observer (`Telemetry`) | Browser-safe only |
| UI | `src/ui/` | Progressive-enhancement DOM controllers (`Navigation`, `ThemeController`, `CuriosityDrawer`, `LadderGame`) | Works gracefully without WebGL |
| Canvas | `src/canvas/` | Code-split, lazy-loaded PixiJS v8 WebGL2 living stage (`Shaders`, `Motifs`, `Stage`) | Dynamically imported after first paint |
| Operations | `scripts/` | Static build, local Brotli/Gzip server, Cloudflare v1 packager, hygiene, Lighthouse, CDP flame-graph & visual verifiers | Bun runtime only (never bundled into `dist/`) |

## Namespace & Dependency Map

```mermaid
flowchart LR
  Config["config/\nSiteConfig\nCloudflareConfig"] --> Domain["src/domain/\nSeo | Ascent | Atmosphere"]
  Config --> Core["src/core/\nConfig | Logger | Store | Telemetry"]
  Data["data/\nProfile | Curiosities\nLadder | Worlds"] --> UI["src/ui/\nNavigation | ThemeController\nCuriosityDrawer | LadderGame"]
  Domain --> UI
  Core --> UI
  Core --> Main["src/main.ts\nEntrypoint"]
  UI --> Main
  Main -. "dynamic import() after first paint" .-> Canvas["src/canvas/\nStage | Motifs | Shaders\n(PixiJS v8 WebGL2)"]
  Domain --> Canvas
  Core --> Canvas
  Config --> Scripts["scripts/\nbuild | serve-local | prepare-cloudflare\ncheck-hygiene | verify-*"]
  Domain --> Scripts
```

ASCII summary of the build and runtime split:

```text
  [Build Time - Bun + Vite]                     [Browser Runtime - Zero Backend]
  config/ + data/ + src/domain/Seo              index.html (pre-rendered, inline critical CSS)
        |                                             |
        v                                             +--> main-<hash>.js (<= 18 KB Brotli)
  scripts/build.ts ---> dist/                         |      |-- Config, Logger, Store, Telemetry
        |                 |-- index.html              |      |-- Progressive DOM UI controllers
        |                 |-- privacy.html            |
        |                 |-- 404.html                +--> [after first paint / idle]
        |                 |-- _headers / _redirects          dynamic import("canvas-stage" + "pixi-vendor")
        |                 |-- robots.txt / sitemap.xml              |
        |                 |-- site.webmanifest                      +--> PixiJS v8 WebGL2 Stage (weave: 0)
        v
  scripts/prepare-cloudflare.ts ---> .cloudflare/output/v1/
```

## Lazy PixiJS v8 Zero-LCP Strategy

To guarantee 100/100 Lighthouse Performance on both Mobile and Desktop while still rendering an atmospheric WebGL2 stage:

1. **Pre-rendered Semantic HTML First**: `scripts/build.ts` writes complete, readable HTML (`index.html`, `privacy.html`, `404.html`) with SEO metadata, JSON-LD, and accessible headings before any JavaScript executes.
2. **Manual Rollup Chunk Isolation**: `vite.config.ts` isolates `pixi.js` into `pixi-vendor-<hash>.js` and `src/canvas/*` into `canvas-stage-<hash>.js`, keeping `main-<hash>.js` tiny (under 18 KB Brotli).
3. **Post-Paint Dynamic Import**: `src/main.ts` hydrates UI state and starts local `Telemetry` immediately, then defers loading `src/canvas/Stage` until after first paint so initial FCP, LCP, and TBT are never blocked by WebGL initialization.
4. **Motion & Visibility Discipline**:
   - Strict `weave: 0` across all shaders and canvas geometry (zero synthetic camera shake).
   - Automatic render loop pause on `document.visibilityState === "hidden"`.
   - Full respect for `prefers-reduced-motion: reduce`.

## Single Console Sink (`Logger`)

ESLint enforces `no-console: "error"` across `config/`, `data/`, and `src/` with a single explicit exception for `src/core/Logger.ts`.

- Callers obtain a namespaced logger via `Logger.scope("module")`.
- Log levels (`debug`, `info`, `warn`, `error`, `silent`) are controlled through `Config`.
- `Logger.redactString` and context sanitization strip accidental token shapes (`sk-...`, `ghp_...`, `github_pat_...`, `Bearer ...`, `AIza...`) and sensitive context keys (`secret`, `token`, `password`, `apiKey`, `credential`) before emission.
- A bounded 120-entry ring buffer (`Logger.history()`) allows local diagnostics without leaking state over the network.

## Performance Budgets & Verification Gates

All budgets are declared centrally in `config/site.config.ts` (`SiteConfig.BUDGETS`) and enforced automatically:

| Metric | Budget | Enforced By |
| --- | --- | --- |
| Initial JS (`main-*.js`, Brotli q11) | `<= 18,000 B` | `bun run verify:hygiene` |
| Initial CSS (Brotli q11) | `<= 14,000 B` | `bun run verify:hygiene` |
| Total self-hosted fonts | `<= 150,000 B` | `bun run verify:hygiene` |
| `index.html` size | `<= 48,000 B` | `bun run verify:hygiene` |
| Main-thread long tasks | `0` tasks `> 50 ms` | `bun run verify:flamegraph` |
| Cumulative Layout Shift (CLS) | `0` | `bun run verify:flamegraph` & `verify:lighthouse` |
| Lighthouse (Mobile + Desktop) | `100 / 100 / 100 / 100` | `bun run verify:lighthouse` |
| Responsive layout (320px to 1440px) | 0 overflow, visible `<h1>`, 0 console errors | `bun run verify:visual` |
