<p align="center">
  <img src="assets/brand/icon-512.png" alt="loska Narrow Gate & Jacob's Ladder emblem" width="128" height="128" />
</p>

<h1 align="center">loska</h1>

<p align="center">
  Personal website for Dennis Loska (<a href="https://dennisloska.com">dennisloska.com</a> &amp; <a href="https://loska.dev">loska.dev</a>).<br />
  Static Cloudflare Pages build with clean TypeScript namespaces, self-hosted typography, and a deferred PixiJS v8 WebGL2 living canvas.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.9" />
  <img src="https://img.shields.io/badge/PixiJS-v8%20%2B%20WebGL2-E72264?style=flat-square" alt="PixiJS v8 + WebGL2" />
  <img src="https://img.shields.io/badge/Lighthouse-100%2F100%2F100%2F100-0E7A5F?style=flat-square" alt="Lighthouse 100/100/100/100" />
  <img src="https://img.shields.io/badge/Hosting-Cloudflare%20Pages-F38020?style=flat-square&logo=cloudflare&logoColor=white" alt="Cloudflare Pages" />
</p>

---

## Brand Emblem

The Narrow Gate, Jacob's Ladder, and North Star emblem is generated deterministically from [assets/brand/icon-master.svg](assets/brand/icon-master.svg) via `bun scripts/generate-icons.ts`, powering T3 Code's project icon, all browser favicons, the website header, and this repository.

<p align="center">
  <img src="docs/media/loska-icon-preview.png" alt="loska Narrow Gate icon suite on dark and light surfaces" width="92%" />
</p>

---

## Living Film Adaptation (4D Time Axis)

The website also compiles into a standalone, deterministic **78-second, 6-Act, 1920x1080 24fps living film** driven by a decoupled Hybrid WebGL2 + DOM/CSS + `ImageDecoder` engine ([src/movie/](src/movie/), [assets/styles/movie.css](assets/styles/movie.css), [scripts/render-movie.ts](scripts/render-movie.ts)). It adds zero bytes to the production site bundle (`dist/`) and reuses the website's shaders, paintings, engravings, sprites, and typography read-only.

<p align="center">
  <a href="https://github.com/DennisLoska/loska/releases/download/v1.1/loska-living-film.mp4">
    <img src="docs/media/loska-film-preview.jpg" alt="loska 6-Act living film peaks and crossfades (click to watch/download 1080p MP4)" width="96%" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/DennisLoska/loska/releases/tag/v1.1"><strong>Watch / Download 1080p 24fps MP4 (Release v1.1)</strong></a>
  &nbsp;|&nbsp;
  <a href="docs/telos-vortex-living-mural-blueprint.md">Architecture Blueprint</a>
</p>

Re-render locally on GPU (`gl-egl` WebGL2 + FFmpeg; ambient audio synthesis requires Python 3 + NumPy, or pass `--silent` to skip audio):

```bash
bun run movie:render
```

---

## Quick Start

```bash
bun install --frozen-lockfile
bun run dev
```

Build and preview the production bundle locally with real Brotli/Gzip negotiation and Cloudflare `_headers` parity:

```bash
bun run build
bun run serve:local
# Listening on http://127.0.0.1:4173 (override with LOSKA_HOST / LOSKA_PORT)
```

Package for Cloudflare Build Output v1 (`.cloudflare/output/v1`):

```bash
bun run build:cf
```

## Architecture Map

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full 12-factor design and namespace dependency graph.

- `config/`: Static site metadata, budgets, and Cloudflare header/redirect rules (`SiteConfig`, `CloudflareConfig`).
- `assets/`: Unified Narrow Gate icon suite (`assets/brand/`), 33 curated benchmark mixed-media paintings (`assets/paintings/`), 50 original SVG stickers & ink doodles (`assets/stickers/`), self-hosted SIL OFL fonts (`assets/fonts/`), OG card, and layered stylesheets (`assets/styles/`).
- `data/`: Typed frontend content store (`ProfileData`, `CuriositiesData`, `LadderData`, `WorldsData`, `WhispersData`, `CollageData`).
- `src/domain/`: Pure domain logic (`Seo`, `Ascent`, `Atmosphere`) with zero DOM/Pixi/runtime dependencies.
- `src/core/`: Runtime config, single console sink `Logger` with secret redaction, local `Store`, and local-only `Telemetry`.
- `src/ui/`: Progressive-enhancement DOM controllers (`Navigation`, `ThemeController`, `CuriosityDrawer`, `LadderGame`, `WhisperSecrets`).
- `src/canvas/`: Lazy-loaded PixiJS v8 WebGL2 conscious breathing stage (`Shaders`, `Motifs`, `Stage`), strict `weave: 0`, CSP-safe (`pixi.js/unsafe-eval`).
- `src/movie/`: Decoupled 4D time-axis living film engine (`LivingFilmSpec`, `MovieEngine`, `loskaFilmSpec`, `movieEntry`), compiled only on `bun run movie:render` with zero footprint in `dist/`.
- `scripts/`: Pre-renderer, icon generator, sticker generator, GPU offline film renderer (`render-movie.ts`), Brotli/Gzip local server, Cloudflare v1 packager, hygiene checks, Lighthouse runner, raw CDP flame-graph profiler, and multi-viewport visual verifier.

## Verification Matrix

| Gate | Command | What It Checks |
| --- | --- | --- |
| Quick | `bun run verify:quick` | TypeScript (`browser` + `scripts`), ESLint, unit tests |
| Full | `bun run verify:full` | Quick + static build + hygiene/Brotli budgets + unit & integration tests |
| Hygiene | `bun run verify:hygiene` | Zero em-dashes, zero secret/runtime leaks, SEO/CF files, Brotli size budgets |
| Lighthouse | `bun run verify:lighthouse` | Desktop 100/100/100/100 & Mobile 95+ Perf / 100 A11y/BP/SEO against local Brotli server |
| Flame Graph | `bun run verify:flamegraph` | Chrome DevTools CDP trace (0 long tasks > 50ms, frame pacing, CLS 0, 0 errors) |
| Visual | `bun run verify:visual` | Responsive captures (`320px` to `1440px`) across Night, Parchment, Dreamcore, and `/privacy` |

## Deployment & Tailscale Local Preview

- **Cloudflare Pages, Hardening & Dual Domains**: See [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md) for `dennisloska.com` + `loska.dev` setup, DNS records, `cf` security hardening, and `flux` runner registration.
- **Tailscale Preview (tailnet-only, never public Funnel)**:
  ```bash
  bun run build && bun run serve:local
  # In another terminal:
  tailscale serve --bg --https=8444 http://127.0.0.1:4173
  ```
