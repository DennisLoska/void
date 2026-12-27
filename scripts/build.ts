import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { build as viteBuild } from "vite";
import { CloudflareConfig } from "../config/cloudflare.config";
import { SiteConfig } from "../config/site.config";
import { CuriositiesData } from "../data/curiosities.data";
import { LadderData } from "../data/ladder.data";
import { ProfileData } from "../data/profile.data";
import { WorldsData } from "../data/worlds.data";
import { Seo } from "../src/domain/Seo";

const ROOT = path.resolve(import.meta.dirname, "..");
const DIST = path.resolve(process.env.LOSKA_OUT || path.join(ROOT, "dist"));
const ORIGIN = SiteConfig.normalizeOrigin(process.env.SITE_CANONICAL_URL);

const STYLE_ORDER = ["tokens.css", "base.css", "editorial.css", "motion.css"] as const;

/**
 * Tiny pre-paint script (< 350 bytes) that applies persisted theme/lens before first paint
 * so users never experience FOUC. Exact SHA-256 hash is embedded into _headers CSP.
 */
const PREPAINT_SCRIPT =
  '(function(){try{var s=JSON.parse(localStorage.getItem("loska.state.v1")||"{}");var d=document.documentElement.dataset;if(s.theme==="parchment"||s.theme==="night")d.theme=s.theme;if(s.lens==="dreamcore"||s.lens==="chiaroscuro")d.lens=s.lens}catch(e){}})();';

function sha256CspHash(source: string): string {
  const digest = createHash("sha256").update(source, "utf8").digest("base64");
  return `sha256-${digest}`;
}

function minifyCss(raw: string): string {
  return raw
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{}:;,>~])\s*/g, "$1")
    .replace(/;}/g, "}")
    .replace(/\b0(px|rem|em)\b/g, "0")
    .replace(/(:|\s)0\.(\d)/g, "$1.$2")
    .replace(/@media\s*\(/g, "@media(")
    .replace(/\)\s*and\s*\(/g, ")and(")
    .trim();
}

function compactHtmlMarkup(html: string): string {
  return html.replace(/>\s+</g, "><").trim();
}

function buildInlinedCss(): string {
  const stylesDir = path.join(ROOT, "assets", "styles");
  const parts = STYLE_ORDER.map((file) => readFileSync(path.join(stylesDir, file), "utf8"));
  return minifyCss(parts.join("\n"));
}

function findMainEntryAsset(): string {
  const assetsDir = path.join(DIST, "assets");
  const files = readdirSync(assetsDir);
  const entry = files.find((name) => /^main-[A-Za-z0-9_-]+\.js$/.test(name));
  if (!entry) {
    throw new Error(`Unable to locate Vite main entry bundle in ${assetsDir}`);
  }
  return `/assets/${entry}`;
}

function renderHeader(isSubpage: boolean): string {
  const prefix = isSubpage ? "/" : "";
  const navItems = [
    { href: `${prefix}#origins`, label: "Origins" },
    { href: `${prefix}#ethos`, label: "Ethos" },
    { href: `${prefix}#ascent`, label: "Ascent" },
    { href: `${prefix}#worlds`, label: "Worlds" },
    { href: `${prefix}#contact`, label: "Contact" },
  ];

  const navLinks = navItems
    .map((item) => `<a href="${item.href}">${Seo.escapeHtml(item.label)}</a>`)
    .join("");

  return `<header class="site-header" data-nav-open="false">
    <div class="container header-inner">
      <a class="brand" href="${isSubpage ? "/" : "#shore"}" aria-label="Dennis Loska - Back to top">
        <img class="brand-mark" src="/icons/favicon.svg" alt="" width="26" height="26" decoding="async">
        <span class="brand-name">${Seo.escapeHtml(SiteConfig.SITE_NAME)}</span>
      </a>
      <nav id="site-nav" class="site-nav" aria-label="Primary navigation">${navLinks}</nav>
      <div class="header-controls">
        <button type="button" class="control-pill" data-action="toggle-theme" aria-pressed="false" aria-label="Switch to parchment theme">
          <span class="theme-icon" aria-hidden="true">&#9790;</span>
          <span class="theme-label">Night</span>
        </button>
        <button type="button" class="control-pill" data-action="toggle-lens" aria-pressed="false" aria-label="Toggle dreamcore lens">(\\_/)</button>
        <button type="button" class="control-pill nav-toggle" data-action="toggle-nav" aria-expanded="false" aria-controls="site-nav" aria-label="Toggle navigation">
          <span class="nav-toggle-bars" aria-hidden="true"><span></span><span></span><span></span></span>
        </button>
      </div>
    </div>
  </header>`;
}

function renderFooter(isSubpage: boolean): string {
  return `<footer class="site-footer">
    <div class="container footer-inner">
      <p class="colophon-note">${Seo.escapeHtml(ProfileData.COLOPHON.note)}</p>
      <div class="footer-links">
        <a href="/privacy">Privacy</a>
        <a href="${isSubpage ? "/" : "#shore"}">${isSubpage ? "Return to shore" : "Back to top"}</a>
      </div>
    </div>
  </footer>`;
}

function renderShell(options: {
  readonly meta: Seo.PageMeta;
  readonly css: string;
  readonly entryScript: string;
  readonly body: string;
  readonly isSubpage?: boolean;
  readonly includeElevationRail?: boolean;
}): string {
  const headTags = Seo.buildHeadTags(ORIGIN, options.meta);
  const rail = options.includeElevationRail
    ? `<aside class="elevation-rail" aria-hidden="true">
    <span class="rail-code" data-rail-code>00</span>
    <div class="rail-track"><span class="rail-marker" data-rail-marker></span></div>
    <span class="rail-label" data-rail-label>THE SHORE</span>
    <span class="rail-clock" data-rail-clock>22:22 BER</span>
  </aside>`
    : "";

  return `<!DOCTYPE html>
<html lang="en" data-theme="${SiteConfig.DEFAULT_THEME}" data-lens="${SiteConfig.DEFAULT_LENS}">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="theme-color" content="#090D16">
    <link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
    <link rel="manifest" href="/site.webmanifest">
    <link rel="preload" href="/fonts/cormorant-garamond-normal-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="/fonts/cormorant-garamond-italic-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="/fonts/plus-jakarta-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
    ${headTags}
    <style>${options.css}</style>
    <script>${PREPAINT_SCRIPT}</script>
    <script type="module" src="${options.entryScript}"></script>
  </head>
  <body>
    <a class="skip-link" href="#main-content">Skip to content</a>
    <div class="stage-backdrop" aria-hidden="true"></div>
    <div id="loska-stage" class="stage-host" aria-hidden="true"></div>
    ${renderHeader(Boolean(options.isSubpage))}
    ${rail}
    <main id="main-content">${compactHtmlMarkup(options.body)}</main>
    ${renderFooter(Boolean(options.isSubpage))}
  </body>
</html>
`;
}

function renderIndexBody(): string {
  const originsParagraphs = ProfileData.ORIGINS.paragraphs
    .map((p) => `<p>${Seo.escapeHtml(p)}</p>`)
    .join("");

  const factsRows = ProfileData.ORIGINS.quietFacts
    .map(
      (fact) =>
        `<div class="facts-row"><dt>${Seo.escapeHtml(fact.label)}</dt><dd>${Seo.escapeHtml(fact.value)}</dd></div>`,
    )
    .join("");

  const filterButtons = CuriositiesData.CATEGORIES.map(
    (cat, idx) =>
      `<button type="button" class="filter-btn" data-filter="${cat.id}" aria-pressed="${idx === 0 ? "true" : "false"}">${Seo.escapeHtml(cat.label)}</button>`,
  ).join("");

  const curiosityCards = CuriositiesData.ITEMS.map(
    (item) => `<article class="curiosity-card" data-curiosity-category="${item.category}">
      <div class="curiosity-meta"><span>${Seo.escapeHtml(item.tag)}</span><span>${Seo.escapeHtml(item.category)}</span></div>
      <h4>${Seo.escapeHtml(item.title)}</h4>
      <p class="curiosity-subtitle">${Seo.escapeHtml(item.subtitle)}</p>
      <p class="curiosity-note">${Seo.escapeHtml(item.note)}</p>
    </article>`,
  ).join("");

  const pillarCards = ProfileData.PILLARS.map(
    (pillar) => `<article class="pillar-card">
      <span class="pillar-index" aria-hidden="true">${Seo.escapeHtml(pillar.index)}</span>
      <h3>${Seo.escapeHtml(pillar.title)}</h3>
      <blockquote class="pillar-motto">${Seo.escapeHtml(pillar.motto)}</blockquote>
      <p>${Seo.escapeHtml(pillar.body)}</p>
    </article>`,
  ).join("");

  const ladderTiles = LadderData.TILES.map((tile) => {
    const isInitial = tile.index === LadderData.INITIAL_TILE_INDEX;
    const targetTile =
      typeof tile.targetIndex === "number" ? LadderData.TILES[tile.targetIndex] : undefined;
    let badge = "";
    if (tile.kind === "snake") {
      badge = `<span class="tile-badge tile-badge--snake">Snake</span>`;
    } else if (tile.kind === "ladder") {
      badge = `<span class="tile-badge tile-badge--ladder">Ladder</span>`;
    } else if (tile.kind === "deep" || tile.kind === "shore" || tile.kind === "summit") {
      badge = `<span class="tile-badge tile-badge--milestone">${Seo.escapeHtml(tile.kind)}</span>`;
    }
    const targetHint = targetTile
      ? `<span class="tile-target">${tile.kind === "ladder" ? "Ascends" : "Slides"} to ${Seo.escapeHtml(targetTile.code)}</span>`
      : `<span class="tile-target">Station ${tile.index + 1} of ${LadderData.TILES.length}</span>`;

    return `<div class="ladder-tile${isInitial ? " is-active" : ""}" data-ladder-tile="${tile.index}"${isInitial ? ' aria-current="step"' : ""}>
      <div class="ladder-tile-top"><span class="tile-code">${Seo.escapeHtml(tile.code)}</span>${badge}</div>
      <div class="tile-title">${Seo.escapeHtml(tile.title)}</div>
      ${targetHint}
      <span class="pilgrim-dot" aria-hidden="true"></span>
    </div>`;
  }).join("");

  const initialTile = LadderData.TILES[LadderData.INITIAL_TILE_INDEX]!;

  const worldRows = WorldsData.DOORWAYS.map((world) => {
    const link =
      world.href && world.linkLabel
        ? `<a class="world-link" href="${Seo.escapeHtml(world.href)}" target="_blank" rel="noopener noreferrer">${Seo.escapeHtml(world.linkLabel)} &rarr;</a>`
        : "";
    return `<li class="world-row">
      <span class="world-index">${Seo.escapeHtml(world.index)}</span>
      <div>
        <h3 class="world-name">${Seo.escapeHtml(world.name)}</h3>
        <span class="world-domain">${Seo.escapeHtml(world.domain)}</span>
      </div>
      <div>
        <p class="world-summary">${Seo.escapeHtml(world.summary)}</p>
        ${link}
      </div>
    </li>`;
  }).join("");

  const socialItems = ProfileData.SOCIALS.map((social) => {
    const ext = social.external ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<li>
      <a class="social-link" href="${Seo.escapeHtml(social.href)}"${ext}>
        <span class="social-label">${Seo.escapeHtml(social.label)}</span>
        <span class="social-handle">${Seo.escapeHtml(social.handle)}</span>
      </a>
    </li>`;
  }).join("");

  return `<section id="shore" class="chapter hero">
    <div class="container hero-inner">
      <div class="dreamcore-whisper" aria-hidden="true">(\\_/) (&bull;&#12613;&bull;) Looking-Glass Dreamcore Lens</div>
      <p class="eyebrow">${Seo.escapeHtml(ProfileData.HERO.eyebrow)}</p>
      <h1 class="hero-title">
        <span>${Seo.escapeHtml(ProfileData.HERO.headlineTop)}</span>
        <span class="hero-title-bottom">${Seo.escapeHtml(ProfileData.HERO.headlineBottom)}</span>
      </h1>
      <p class="hero-subhead">${Seo.escapeHtml(ProfileData.HERO.subhead)}</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="#origins">${Seo.escapeHtml(ProfileData.HERO.primaryCta)}</a>
        <a class="btn btn-secondary" href="#contact">${Seo.escapeHtml(ProfileData.HERO.secondaryCta)}</a>
      </div>
      <button type="button" class="rabbit-invite" data-action="follow-rabbit" aria-pressed="false">
        <span class="rabbit-glyph" aria-hidden="true">(\\_/)</span>
        <span data-rabbit-text>${Seo.escapeHtml(ProfileData.HERO.rabbitHint)}</span>
      </button>
    </div>
  </section>

  <section id="origins" class="chapter">
    <div class="container">
      <div class="chapter-header">
        <p class="eyebrow">${Seo.escapeHtml(ProfileData.ORIGINS.eyebrow)}</p>
        <h2>${Seo.escapeHtml(ProfileData.ORIGINS.heading)}</h2>
      </div>
      <div class="origins-grid">
        <div class="origins-prose">${originsParagraphs}</div>
        <aside class="facts-panel" aria-label="Quiet facts">
          <p class="facts-title">Quiet facts</p>
          <dl class="facts-list">${factsRows}</dl>
        </aside>
      </div>
      <div class="curiosities-block">
        <div class="curiosities-head">
          <div>
            <p class="eyebrow">CURIOSITIES SHELF</p>
            <h3>Down the rabbit hole</h3>
          </div>
          <p class="curiosity-count" data-curiosity-count>${CuriositiesData.ITEMS.length} notes</p>
        </div>
        <div class="filter-bar" role="group" aria-label="Filter curiosities by category" data-curiosity-filters>${filterButtons}</div>
        <div class="curiosities-grid" data-curiosity-grid>${curiosityCards}</div>
      </div>
    </div>
  </section>

  <section id="ethos" class="chapter">
    <div class="container">
      <div class="chapter-header">
        <p class="eyebrow">02 &middot; ETHOS</p>
        <h2>What I stand for.</h2>
      </div>
      <div class="pillars-grid">${pillarCards}</div>
    </div>
  </section>

  <section id="ascent" class="chapter">
    <div class="container">
      <div class="chapter-header">
        <p class="eyebrow">03 &middot; SNAKES &amp; LADDERS</p>
        <h2>A quiet ascent.</h2>
        <p class="chapter-lead">Ten stations from The Deep (-03) through The Shore (00) up Jacob's Ladder to The Summit (+06). Snakes name honest detours; ladders lift by simplicity and grace.</p>
      </div>
      <div class="ladder-shell">
        <div class="ladder-board" aria-label="Snakes and Ladders pilgrimage board">${ladderTiles}</div>
        <div class="ladder-readout" aria-live="polite">
          <div>
            <div class="ladder-status-line" data-ladder-status>${Seo.escapeHtml(initialTile.code)} &middot; ${Seo.escapeHtml(initialTile.title.toUpperCase())}</div>
            <p class="ladder-message" data-ladder-message>${Seo.escapeHtml(initialTile.message)}</p>
          </div>
          <div class="ladder-stats">
            <div><span>Turns</span><span class="ladder-stat-value" data-ladder-turns>0</span></div>
            <div><span>Snakes</span><span class="ladder-stat-value" data-ladder-snakes>0</span></div>
            <div><span>Ladders</span><span class="ladder-stat-value" data-ladder-ladders>0</span></div>
          </div>
        </div>
        <div class="ladder-controls">
          <button type="button" class="btn btn-primary" data-action="ladder-step">Take a step</button>
          <button type="button" class="btn btn-secondary" data-action="ladder-deep">Into the deep</button>
          <button type="button" class="btn btn-ghost" data-action="ladder-reset">Return to shore</button>
        </div>
      </div>
    </div>
  </section>

  <section id="worlds" class="chapter">
    <div class="container">
      <div class="chapter-header">
        <p class="eyebrow">04 &middot; SELECTED WORLDS</p>
        <h2>Doorways worth opening.</h2>
      </div>
      <ol class="worlds-list">${worldRows}</ol>
    </div>
  </section>

  <section id="contact" class="chapter">
    <div class="container contact-grid">
      <div>
        <p class="eyebrow">${Seo.escapeHtml(ProfileData.CONTACT.eyebrow)}</p>
        <h2>${Seo.escapeHtml(ProfileData.CONTACT.heading)}</h2>
        <p class="chapter-lead">${Seo.escapeHtml(ProfileData.CONTACT.body)}</p>
      </div>
      <ul class="socials-list" aria-label="Contact and social links">${socialItems}</ul>
    </div>
  </section>`;
}

function renderPrivacyBody(): string {
  return `<section class="container subpage">
    <p class="eyebrow">PRIVACY &middot; ZERO TRACKING</p>
    <h1>Privacy by absence.</h1>
    <p>This website is built as a static document with no server-side sessions, no analytics beacons, no third-party scripts, and no cookies.</p>
    <div class="subpage-card">
      <h2>What stays on your machine</h2>
      <ul class="subpage-list">
        <li><strong>Local preferences only:</strong> Your selected theme (Night or Parchment), lens (Chiaroscuro or Dreamcore), and Snakes &amp; Ladders tile position are stored locally in <code>localStorage</code> under <code>loska.state.v1</code> and never leave your browser.</li>
        <li><strong>Self-hosted assets:</strong> All fonts, icons, stylesheets, and scripts are served directly from this origin. No external font CDNs or tracking pixels are contacted.</li>
        <li><strong>Direct contact:</strong> If you email <a href="mailto:${Seo.escapeHtml(SiteConfig.AUTHOR.email)}">${Seo.escapeHtml(SiteConfig.AUTHOR.email)}</a>, your message is handled solely for direct correspondence.</li>
      </ul>
    </div>
    <div class="hero-actions subpage-actions">
      <a class="btn btn-primary" href="/">Return to the shore</a>
    </div>
  </section>`;
}

function renderNotFoundBody(): string {
  return `<section class="container subpage">
    <p class="eyebrow">404 &middot; DOWN THE WRONG CORRIDOR</p>
    <h1>This hallway leads nowhere.</h1>
    <p class="not-found-rabbit" aria-hidden="true">(\\_/) (&bull;&#12613;&bull;)</p>
    <p>You followed a curious path past the edge of the map. Even Alice eventually stepped back through the looking glass onto dry ground.</p>
    <div class="hero-actions subpage-actions">
      <a class="btn btn-primary" href="/">Return to the shore</a>
      <a class="btn btn-secondary" href="/#origins">Begin the descent</a>
    </div>
  </section>`;
}

function crc32(buf: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i]!;
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i++) {
    out[4 + i] = type.charCodeAt(i);
  }
  out.set(data, 8);
  const crcInput = out.subarray(4, 8 + data.length);
  view.setUint32(8 + data.length, crc32(crcInput), false);
  return out;
}

/**
 * Pure-TS zlib PNG generator producing a valid, compressed 1200x630 editorial card
 * when headless Chromium is not available in the build environment.
 */
function generateFallbackOgPng(width: number, height: number): Uint8Array {
  const stride = 1 + width * 3;
  const raw = new Uint8Array(stride * height);

  const setPx = (x: number, y: number, r: number, g: number, b: number): void => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const offset = y * stride + 1 + x * 3;
    raw[offset] = r;
    raw[offset + 1] = g;
    raw[offset + 2] = b;
  };

  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // Filter type 0 (None)
    for (let x = 0; x < width; x++) {
      const dx = (x - width * 0.74) / (width * 0.45);
      const dy = (y - height * 0.45) / (height * 0.65);
      const glow = Math.max(0, 1 - (dx * dx + dy * dy));
      const r = Math.min(255, Math.round(9 + glow * 42));
      const g = Math.min(255, Math.round(13 + glow * 34));
      const b = Math.min(255, Math.round(22 + glow * 26));
      setPx(x, y, r, g, b);
    }
  }

  // Hairline gold frame
  for (let x = 36; x < width - 36; x++) {
    setPx(x, 36, 120, 102, 68);
    setPx(x, height - 37, 120, 102, 68);
  }
  for (let y = 36; y < height - 36; y++) {
    setPx(36, y, 120, 102, 68);
    setPx(width - 37, y, 120, 102, 68);
  }

  // Narrow Gate & Jacob's Ladder emblem on the right
  const cx = 880;
  const baseY = 460;
  const topY = 210;
  for (let y = topY; y <= baseY; y++) {
    for (let dx = -1; dx <= 1; dx++) {
      setPx(cx - 26 + dx, y, 230, 196, 122);
      setPx(cx + 26 + dx, y, 230, 196, 122);
    }
  }
  for (const rungY of [260, 305, 350, 395, 440]) {
    for (let x = cx - 26; x <= cx + 26; x++) {
      setPx(x, rungY, 230, 196, 122);
      setPx(x, rungY + 1, 230, 196, 122);
    }
  }

  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width, false);
  ihdrView.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = deflateSync(raw, { level: 9 });
  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const chunks = [
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", new Uint8Array(compressed)),
    pngChunk("IEND", new Uint8Array(0)),
  ];

  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const png = new Uint8Array(total);
  let cursor = 0;
  for (const chunk of chunks) {
    png.set(chunk, cursor);
    cursor += chunk.length;
  }
  return png;
}

function readPngDimensions(png: Uint8Array): { width: number; height: number } | null {
  if (png.length < 24) return null;
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < sig.length; i++) {
    if (png[i] !== sig[i]) return null;
  }
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  return {
    width: view.getUint32(16, false),
    height: view.getUint32(20, false),
  };
}

function generateOgCardPng(svgPath: string, outPath: string): void {
  const candidates = [
    process.env.CHROMIUM_PATH,
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
  ].filter((p): p is string => Boolean(p && existsSync(p)));

  const chromium = candidates[0];
  if (chromium) {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "loska-og-"));
    try {
      const svgMarkup = readFileSync(svgPath, "utf8");
      const fontsDir = path.join(ROOT, "assets", "fonts");
      const htmlPath = path.join(tmpDir, "og.html");
      const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
@font-face{font-family:"Cormorant Garamond";src:url("file://${path.join(fontsDir, "cormorant-garamond-normal-latin.woff2")}") format("woff2");font-weight:300 600;}
@font-face{font-family:"Plus Jakarta Sans";src:url("file://${path.join(fontsDir, "plus-jakarta-sans-latin.woff2")}") format("woff2");font-weight:200 800;}
@font-face{font-family:"Space Mono";src:url("file://${path.join(fontsDir, "space-mono-normal-latin.woff2")}") format("woff2");font-weight:400;}
html,body{margin:0;padding:0;width:1200px;height:630px;overflow:hidden;background:#090D16;}
svg{display:block;width:1200px;height:630px;}
</style>
</head>
<body>${svgMarkup}</body>
</html>`;
      writeFileSync(htmlPath, html, "utf8");
      execFileSync(
        chromium,
        [
          "--headless=new",
          "--no-sandbox",
          "--disable-gpu",
          "--disable-dev-shm-usage",
          "--hide-scrollbars",
          "--force-device-scale-factor=1",
          "--window-size=1200,630",
          `--screenshot=${outPath}`,
          `file://${htmlPath}`,
        ],
        { stdio: "ignore", timeout: 15_000 },
      );

      if (existsSync(outPath)) {
        const bytes = readFileSync(outPath);
        const dims = readPngDimensions(bytes);
        if (dims && dims.width === 1200 && dims.height === 630) {
          return;
        }
      }
    } catch {
      // Fall back to deterministic pure-TS PNG encoder below.
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  writeFileSync(outPath, generateFallbackOgPng(1200, 630));
}

async function run(): Promise<void> {
  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });

  await viteBuild({
    root: ROOT,
    build: {
      outDir: DIST,
      emptyOutDir: false,
    },
  });

  // Copy self-hosted fonts and bespoke icons
  mkdirSync(path.join(DIST, "fonts"), { recursive: true });
  mkdirSync(path.join(DIST, "icons"), { recursive: true });
  cpSync(path.join(ROOT, "assets", "fonts"), path.join(DIST, "fonts"), { recursive: true });
  cpSync(path.join(ROOT, "assets", "icons", "favicon.svg"), path.join(DIST, "icons", "favicon.svg"));

  // Render 1200x630 Open Graph PNG
  generateOgCardPng(path.join(ROOT, "assets", "icons", "og-card.svg"), path.join(DIST, "og-card.png"));

  const css = buildInlinedCss();
  const entryScript = findMainEntryAsset();
  const prepaintHash = sha256CspHash(PREPAINT_SCRIPT);

  const indexHtml = renderShell({
    meta: {
      path: "/",
      title: SiteConfig.DEFAULT_TITLE,
      description: SiteConfig.DEFAULT_DESCRIPTION,
    },
    css,
    entryScript,
    body: renderIndexBody(),
    includeElevationRail: true,
  });

  const privacyHtml = renderShell({
    meta: {
      path: "/privacy",
      title: `Privacy - ${SiteConfig.SITE_NAME}`,
      description:
        "Zero-tracking static privacy note for dennisloska.com and loska.dev. No cookies, no backend, no analytics.",
    },
    css,
    entryScript,
    body: renderPrivacyBody(),
    isSubpage: true,
  });

  const notFoundHtml = renderShell({
    meta: {
      path: "/404",
      title: `404 - ${SiteConfig.SITE_NAME}`,
      description: "Page not found. Return to The Shore on dennisloska.com.",
      noIndex: true,
    },
    css,
    entryScript,
    body: renderNotFoundBody(),
    isSubpage: true,
  });

  writeFileSync(path.join(DIST, "index.html"), indexHtml, "utf8");
  writeFileSync(path.join(DIST, "privacy.html"), privacyHtml, "utf8");
  writeFileSync(path.join(DIST, "404.html"), notFoundHtml, "utf8");
  writeFileSync(path.join(DIST, "robots.txt"), Seo.buildRobotsTxt(ORIGIN), "utf8");
  writeFileSync(
    path.join(DIST, "sitemap.xml"),
    Seo.buildSitemapXml(ORIGIN, new Date().toISOString().slice(0, 10)),
    "utf8",
  );
  writeFileSync(path.join(DIST, "llms.txt"), Seo.buildLlmsTxt(ORIGIN), "utf8");
  writeFileSync(path.join(DIST, "site.webmanifest"), Seo.buildManifest(), "utf8");
  writeFileSync(path.join(DIST, "_headers"), CloudflareConfig.buildHeaders(prepaintHash), "utf8");
  writeFileSync(path.join(DIST, "_redirects"), CloudflareConfig.buildRedirects(), "utf8");

  console.log(
    `Built static editorial site into ${DIST} (index.html=${Buffer.byteLength(indexHtml)}B, css=${Buffer.byteLength(css)}B, csp=${prepaintHash})`,
  );
}

await run();
