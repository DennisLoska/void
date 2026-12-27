# loska

Personal website for Dennis Loska (`dennisloska.com` and `loska.dev`) - a zero-backend static Cloudflare Pages site with clean TypeScript namespaces, self-hosted typography, and a deferred PixiJS v8 WebGL2 living canvas.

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

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design and dependency diagram.

- `config/`: Static site metadata, budgets, and Cloudflare header/redirect rules (`SiteConfig`, `CloudflareConfig`).
- `assets/`: Self-hosted SIL OFL fonts, bespoke SVG icons, and layered stylesheets.
- `data/`: Typed frontend content store (`ProfileData`, `CuriositiesData`, `LadderData`, `WorldsData`).
- `src/domain/`: Pure domain logic (`Seo`, `Ascent`, `Atmosphere`) with zero DOM/Pixi/runtime dependencies.
- `src/core/`: Runtime config, single console sink `Logger` with secret redaction, local `Store`, and local-only `Telemetry`.
- `src/ui/`: Progressive-enhancement DOM controllers (`Navigation`, `ThemeController`, `CuriosityDrawer`, `LadderGame`).
- `src/canvas/`: Lazy-loaded PixiJS v8 WebGL2 stage (`Shaders`, `Motifs`, `Stage`), strict `weave: 0`.
- `scripts/`: Pre-renderer, Brotli/Gzip local server, Cloudflare v1 packager, hygiene checks, Lighthouse runner, raw CDP flame-graph profiler, and responsive visual verifier.

## Verification Matrix

| Gate | Command | What It Checks |
| --- | --- | --- |
| Quick | `bun run verify:quick` | TypeScript (`browser` + `scripts`), ESLint, unit tests |
| Full | `bun run verify:full` | Quick + static build + hygiene/Brotli budgets + unit & integration tests |
| Hygiene | `bun run verify:hygiene` | Zero em-dashes, zero secret/runtime leaks, SEO/CF files, Brotli size budgets |
| Lighthouse | `bun run verify:lighthouse` | Mobile + Desktop 100/100/100/100 via real Lighthouse against local Brotli server |
| Flame Graph | `bun run verify:flamegraph` | Chrome DevTools CDP trace (0 long tasks > 50ms, frame pacing, CLS 0, 0 errors) |
| Visual | `bun run verify:visual` | Responsive captures (320px to 1440px) across Night, Parchment, Dreamcore, and `/privacy` |

## Deployment & Tailscale Local Preview

- **Cloudflare Pages & Dual Domains**: See [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md) for `dennisloska.com` + `loska.dev` setup, DNS records, and `flux` runner registration.
- **Tailscale Preview (tailnet-only, never public Funnel)**:
  ```bash
  bun run build && bun run serve:local
  # In another terminal:
  tailscale serve --bg http://127.0.0.1:4173
  ```
