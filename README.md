<p align="center">
  <img src="assets/brand/icon-512.png" alt="loska nocturnal star emblem" width="76" height="76" />
</p>

<h1 align="center">dennis loska</h1>

<p align="center">
  <em>Between the void and the workshop.</em><br />
  <a href="https://dennisloska.com">dennisloska.com</a> &middot; <a href="https://loska.dev">loska.dev</a> &middot; <a href="https://github.com/DennisLoska/loska/releases/tag/v1.1">Watch the 78s Living Film (1080p)</a>
</p>

<p align="center">
  <a href="https://github.com/DennisLoska/loska/releases/tag/v1.1" title="Watch the 78-second 1080p Living Film (Release v1.1)">
    <img src="docs/media/loska-hero.jpg" alt="dennisloska.com living nocturnal painting - Act I: The Shore" width="100%" />
  </a>
</p>

My personal site is not a portfolio template, a header, or a feed. It is a single nocturnal canvas you descend through: layered watercolor worlds, public-domain engravings, animated sprites, whispered literature, and a breathing WebGL2 atmosphere that shifts from a moonlit shore through cathedral peaks, a thorny forest, and a quiet desert down to Dante's starry ocean.

---

### The Living Film

The same canvas compiles into a deterministic **78-second, 6-Act, 1920x1080 24fps film** where vertical scroll becomes continuous cinema time - backdrops dissolve across 2.8-second GPU crossfades while plates, animated sprites, and typewritten lines enter and fade in waves.

<p align="center">
  <a href="https://github.com/DennisLoska/loska/releases/tag/v1.1" title="Watch or download the 1080p 24fps Living Film">
    <img src="docs/media/loska-acts.jpg" alt="Act III Cathedral Peaks, Act IV Thorny Forest, and Act VI Starry Ocean" width="100%" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/DennisLoska/loska/releases/download/v1.1/loska-living-film.mp4"><strong>Watch / Download MP4 (1080p &middot; 24fps &middot; 78s)</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="https://github.com/DennisLoska/loska/releases/tag/v1.1">Release v1.1</a>
  &nbsp;&middot;&nbsp;
  <a href="docs/telos-vortex-living-mural-blueprint.md">Film Engine Notes</a>
</p>

---

### Inside

- **Zero header, zero cards, zero tracking.** Static HTML and self-hosted fonts deployed on Cloudflare Pages, with no cookies, no analytics, and a PixiJS v8 / WebGL2 living atmosphere layered underneath.
- **Hidden charms & living details.** Clickable marginalia, rotating spirals, autonomous blinking eyes, shooting stars, and a `/privacy` page that refuses to take itself too seriously.
- **Decoupled film engine.** The 4D cinema renderer (`src/movie/` + `scripts/render-movie.ts`) reuses the site's shaders and art read-only and adds zero bytes to the deployed site.

### Run Locally

```bash
bun install --frozen-lockfile
bun run dev           # live site
bun run build         # static production build -> dist/
bun run movie:render  # render 78s 1080p MP4 on GPU (--silent skips Python/NumPy score)
```

For architecture notes, budgets, and Cloudflare setup, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md).

## Update the CV

Edit [cv/content.ts](cv/content.ts) and follow the [CV editing and export guide](cv/README.md) to curate each role, regenerate the PDF and DOCX, and verify both files.

Share `https://dennisloska.com/cv` as the web CV and upload the PDF or DOCX directly to application portals.
