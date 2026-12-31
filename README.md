<p align="center">
  <img src="assets/brand/icon-512.png" alt="void pixel spiral emblem" width="112" height="112" />
</p>

<h1 align="center">void</h1>

<p align="center">
  <strong>Living-painting personal art site hosted at <a href="https://void.telendil.com">void.telendil.com</a>.</strong><br />
  <em>Between the void and the workshop.</em>
</p>

<p align="center">
  <a href="https://void.telendil.com"><img src="https://img.shields.io/badge/Live-void.telendil.com-0c0e24?style=flat-square&logo=cloudflare&logoColor=white" alt="Live at void.telendil.com" /></a>
  <img src="https://img.shields.io/badge/Bun-runtime-black?style=flat-square&logo=bun&logoColor=white" alt="Bun runtime" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript strict" />
  <img src="https://img.shields.io/badge/PixiJS-v8%20WebGL2-E72264?style=flat-square&logo=webgl&logoColor=white" alt="PixiJS v8 WebGL2" />
  <img src="https://img.shields.io/badge/Cloudflare-static%20assets-F38020?style=flat-square&logo=cloudflarepages&logoColor=white" alt="Cloudflare static assets" />
  <img src="https://img.shields.io/badge/Tracking-zero-16A34A?style=flat-square" alt="Zero tracking" />
</p>

<p align="center">
  <a href="https://void.telendil.com">Live Site</a> &middot;
  <a href="#highlights">Highlights</a> &middot;
  <a href="#the-living-film">Living Film</a> &middot;
  <a href="#architecture">Architecture</a> &middot;
  <a href="#quick-start">Quick Start</a> &middot;
  <a href="#verification">Verification</a> &middot;
  <a href="#deployment">Deployment</a>
</p>

<p align="center">
  <a href="https://void.telendil.com" title="Visit void.telendil.com">
    <img src="docs/media/loska-hero.jpg" alt="void.telendil.com living nocturnal painting - Act I: The Shore" width="100%" />
  </a>
</p>

---

`void` is not a portfolio template, a header, or a feed. It is a single nocturnal canvas you descend through: layered watercolor worlds, public-domain engravings, animated sprites, whispered literature, and a breathing PixiJS v8 / WebGL2 atmosphere that shifts from a moonlit shore through cathedral peaks, a thorny forest, and a quiet desert down to Dante's starry ocean.

## Highlights

- **Single nocturnal canvas.** Zero header, zero cards, zero feed. Vertical scroll moves smoothly through layered chiaroscuro worlds with Night, Parchment, and Dreamcore lenses.
- **Zero backend, zero tracking.** Compiles to static HTML, CSS, JS, self-hosted SIL OFL fonts, and optimized media for Cloudflare (`void.telendil.com`) with no cookies and no third-party trackers.
- **Post-paint WebGL2 atmosphere.** PixiJS v8 is dynamically imported after first paint so initial FCP, LCP, and TBT stay untouched, with automatic pause when hidden and full respect for `prefers-reduced-motion`.
- **Hidden charms & living details.** Clickable marginalia, rotating spirals, autonomous blinking eyes, shooting stars, a curiosity drawer, and a `/privacy` page that refuses to take itself too seriously.
- **Decoupled 4D film engine.** The cinema renderer (`src/movie/` + `scripts/render-movie.ts`) reuses the site's shaders and art read-only to compile a deterministic 78-second film while adding zero bytes to the deployed site.
- **Enforced performance & hygiene budgets.** Automated gates verify Brotli/Gzip size caps, zero runtime specifier leaks, 0 main-thread long tasks (> 50ms), CLS 0, and 100/100 Lighthouse scores.

## The Living Film

The same canvas compiles into a deterministic **78-second, 6-Act, 1920x1080 24fps film** where vertical scroll becomes continuous cinema time: backdrops dissolve across 2.8-second GPU crossfades while plates, animated sprites, and typewritten lines enter and fade in waves.

<p align="center">
  <img src="docs/media/loska-acts.jpg" alt="Act III Cathedral Peaks, Act IV Thorny Forest, and Act VI Starry Ocean" width="100%" />
</p>

<p align="center">
  <a href="docs/media/void-living-film.mp4"><strong>Living Film MP4 (1080p &middot; 24fps &middot; 78s)</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="docs/telos-vortex-living-mural-blueprint.md">Film Engine Notes</a>
  &nbsp;&middot;&nbsp;
  <a href="docs/ARCHITECTURE.md">Architecture Guide</a>
  &nbsp;&middot;&nbsp;
  <a href="docs/CLOUDFLARE.md">Cloudflare Guide</a>
</p>

## Architecture

The repository follows a strict 12-factor separation of concerns with PascalCase TypeScript namespaces and a single scoped `Logger` console sink:

| Layer | Responsibility |
| --- | --- |
| `config/` | Static site, domain (`void.telendil.com`), budget, and Cloudflare configuration (`SiteConfig`, `CloudflareConfig`). |
| `assets/` | Self-hosted SIL OFL fonts, brand icon set (`assets/brand/`), bespoke SVG icons, and layered stylesheets. |
| `data/` | Typed frontend content store (`ProfileData`, `CuriositiesData`, `LadderData`, `WorldsData`, `CollageData`, `WhispersData`). |
| `src/core/` | Runtime configuration, scoped `Logger`, `Store`, and local-only `Telemetry`. |
| `src/domain/` | Pure domain namespaces (`Seo`, `Ascent`, `Atmosphere`) with zero DOM, Pixi, or Node dependencies. |
| `src/canvas/` | Code-split, lazy-loaded PixiJS v8 WebGL2 engine (`Shaders`, `Motifs`, `Stage`). |
| `src/ui/` | Progressive-enhancement DOM controllers (`Navigation`, `ThemeController`, `CuriosityDrawer`, `LadderGame`). |
| `src/movie/` | Decoupled 4D cinema renderer reusing shaders and art read-only. |
| `scripts/` | Static pre-renderer, Brotli/Gzip local preview server, icon generator, Cloudflare packager, hygiene and audit runners. |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design contract.

## Quick Start

```bash
bun install --frozen-lockfile
bun run dev           # live Vite dev server
bun run build         # static production build -> dist/
bun run serve:local   # Brotli/Gzip local preview with _headers parity
bun run movie:render  # render 78s 1080p MP4 on GPU (--silent skips Python/NumPy score)
```

To regenerate all favicon and PNG brand derivatives from `assets/brand/icon-master.png`:

```bash
bun scripts/generate-icons.ts
```

## Verification

| Gate | Command | Checks |
| --- | --- | --- |
| Quick | `bun run verify:quick` | TypeScript (`browser` + `scripts`), ESLint, unit tests |
| Full | `bun run verify:full` | Quick + static build + hygiene/budgets + integration tests |
| Lighthouse | `bun run verify:lighthouse` | Mobile + Desktop 100/100/100/100 against local Brotli server |
| Flame Graph | `bun run verify:flamegraph` | Chrome DevTools CDP tracing (0 long tasks, frame pacing, CLS 0) |
| Visual | `bun run verify:visual` | Desktop + mobile captures across Night, Parchment, and Dreamcore lenses |

## Deployment

`void` deploys as a static bundle to Cloudflare Workers Assets / Cloudflare Pages:

```bash
bun run build
bun run build:cf
```

For domain routing, security headers, and zone hardening, see [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md).
