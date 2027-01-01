# loska - Engineering & Art Direction Guide

`loska` is Dennis Loska's static personal website for `dennisloska.com` and `loska.dev`.

## Architectural Invariants

1. **Zero Backend, Cloudflare Pages Ready**: Everything compiles to static HTML, CSS, JS, fonts, and vector/raster assets under `dist/` (and optionally `.cloudflare/output/v1` via `bun run build:cf`). Never introduce server-side state, cookies, or third-party trackers.
2. **12-Factor Separation of Concerns**:
   - `config/`: Static site and Cloudflare configuration (`SiteConfig`, `CloudflareConfig`).
   - `assets/`: Self-hosted SIL OFL fonts, bespoke SVG icons, layered stylesheets.
   - `data/`: Typed frontend content store (`ProfileData`, `CuriositiesData`, `LadderData`, `WorldsData`).
   - `src/core/`: Runtime configuration, scoped `Logger`, `Store`, and local-only `Telemetry`.
   - `src/domain/`: Pure domain namespaces (`Seo`, `Ascent`, `Atmosphere`) with zero DOM/Pixi/Node dependencies.
   - `src/canvas/`: Code-split, lazy-loaded PixiJS v8 WebGL2 engine (`Shaders`, `Motifs`, `Stage`).
   - `src/ui/`: Progressive-enhancement DOM controllers (`Navigation`, `ThemeController`, `CuriosityDrawer`, `LadderGame`).
   - `scripts/`: Static pre-renderer, Brotli/Gzip local preview server, Cloudflare packager, hygiene checks, Lighthouse 100/100 runner, Chrome DevTools CDP flame-graph profiler, visual snapshot runner.
3. **Clean TypeScript Namespaces**: Export domain, core, config, data, canvas, and UI APIs as clean PascalCase `export namespace` modules.
4. **Single Console Sink (`Logger`)**: ESLint enforces `no-console: "error"` across `config/`, `data/`, and `src/` except `src/core/Logger.ts`. All runtime logs go through `Logger.scope(...)`.
5. **Performance & SEO Contract**:
   - Lighthouse: 100/100 across Performance, Accessibility, Best Practices, and SEO (Mobile and Desktop). CI runners accept 95+ performance.
   - Chrome DevTools flame graph: 0 main-thread long tasks (> 50ms; > 100ms on GPU-less CI runners), CLS = 0, smooth PixiJS v8 WebGL2 rendering with automatic pause when hidden and full respect for `prefers-reduced-motion`.
   - PixiJS v8 must stay dynamically imported after first paint so initial FCP/LCP/TBT remain untouched.
6. **Art Direction & Hygiene**:
   - Never emit the em-dash character (U+2014) anywhere in source, content, comments, docs, or commit messages.
   - Strict `weave: 0` on all canvas/shader motion (no synthetic camera shake).
   - Originality covenant: honor dreamcore / tarot-zine / chiaroscuro grammar through 100% original code, shaders, and vector geometry. Never copy or commit third-party copyrighted art.
   - Tailscale preview is strictly tailnet-only (`tailscale serve`), never public Tailscale Funnel.

## CV workflow

For any work on Dennis Loska's CV, resume, `/cv` page, career history, or application downloads, read and apply the [curriculum-vitae skill](.agents/skills/curriculum-vitae/SKILL.md) before making changes. Use [the CV guide](cv/README.md) for the editorial targets, ATS guidance, export workflow, and verification steps.

## Verification Matrix

| Gate | Command | Checks |
| --- | --- | --- |
| Quick | `bun run verify:quick` | TypeScript (`browser` + `scripts`), ESLint, unit tests |
| Full | `bun run verify:full` | Quick + static build + hygiene/budgets + integration tests |
| Lighthouse | `bun run verify:lighthouse` | Mobile + Desktop 100/100/100/100 against local Brotli server |
| Flame Graph | `bun run verify:flamegraph` | Chrome DevTools CDP Tracing proof (0 long tasks, frame pacing, CLS 0) |
| Visual | `bun run verify:visual` | Desktop + mobile captures across Night, Parchment, and Dreamcore lens |
