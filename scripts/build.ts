import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { transformSync } from "esbuild";
import { build as viteBuild } from "vite";
import { CloudflareConfig } from "../config/cloudflare.config";
import { SiteConfig } from "../config/site.config";
import { CvDocuments } from "../cv/documents";
import { CvPage } from "../cv/page";
import { CollageData } from "../data/collage.data";
import { CuriositiesData } from "../data/curiosities.data";
import { ProfileData } from "../data/profile.data";
import { WhispersData } from "../data/whispers.data";
import { WorldsData } from "../data/worlds.data";
import { Seo } from "../src/domain/Seo";

const ROOT = path.resolve(import.meta.dirname, "..");
const DIST = path.resolve(process.env.LOSKA_OUT || path.join(ROOT, "dist"));
const ORIGIN = SiteConfig.normalizeOrigin(process.env.SITE_CANONICAL_URL);

const STYLE_ORDER = ["tokens.css", "base.css", "editorial.css", "motion.css"] as const;

const PREPAINT_SCRIPT =
  '(function(){try{var s=JSON.parse(localStorage.getItem("loska.state.v1")||"{}");var d=document.documentElement.dataset;d.theme="night";if(s.lens==="dreamcore"||s.lens==="chiaroscuro")d.lens=s.lens}catch(e){}})();';

function sha256CspHash(source: string): string {
  const digest = createHash("sha256").update(source, "utf8").digest("base64");
  return `sha256-${digest}`;
}

function minifyCss(raw: string): string {
  return transformSync(raw, { loader: "css", minify: true }).code.trim();
}

function compactHtmlMarkup(html: string): string {
  const preserved: string[] = [];
  const masked = html.replace(
    /<span class="ascii-sign-box">[\s\S]*?<\/span>/g,
    (block) => {
      const idx = preserved.push(block) - 1;
      return `__LOSKA_PRE_${idx}__`;
    },
  );
  const compacted = masked
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/>\s+</g, "><")
    .replace(/\n\s+/g, " ")
    .trim();
  return compacted.replace(/__LOSKA_PRE_(\d+)__/g, (_, i: string) => preserved[Number(i)] ?? "");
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

const assetHashCache = new Map<string, string>();

function assetUrl(relPath: string): string {
  const clean = relPath.replace(/^\/+/, "");
  let hash = assetHashCache.get(clean);
  if (!hash) {
    const absPath = path.join(ROOT, "assets", clean);
    hash = existsSync(absPath)
      ? createHash("sha256").update(readFileSync(absPath)).digest("hex").slice(0, 8)
      : "v1";
    assetHashCache.set(clean, hash);
  }
  return `/${clean}?v=${hash}`;
}

function renderPlate(
  name: string,
  w: number,
  h: number,
  cls: string,
  style = "",
  _lowPriority = true,
  scrollFx = "",
): string {
  const loadAttrs = 'loading="lazy" fetchpriority="low" decoding="async"';
  const styleAttr = style ? ` style="${style}"` : "";
  const fxAttr = scrollFx ? ` data-scroll-fx="${scrollFx}"` : "";
  return `<picture class="art-cutout ${cls}"${styleAttr}${fxAttr}><source srcset="${assetUrl(`paintings/${name}.avif`)}" type="image/avif"><img src="${assetUrl(`paintings/${name}.webp`)}" alt="" width="${w}" height="${h}" ${loadAttrs}></picture>`;
}

function renderSticker(
  file: string,
  w: number,
  h: number,
  cls: string,
  style = "",
): string {
  const styleAttr = style ? ` style="${style}"` : "";
  return `<img class="sticker-raw ${cls}"${styleAttr} src="${assetUrl(`stickers/${file}`)}" alt="" width="${w}" height="${h}" loading="lazy">`;
}

function renderGif(
  file: string,
  w: number,
  h: number,
  cls: string,
  style = "",
): string {
  const styleAttr = style ? ` style="${style}"` : "";
  return `<img class="sticker-raw gif-raw ${cls}"${styleAttr} src="${assetUrl(`gifs/${file}`)}" alt="" width="${w}" height="${h}" loading="lazy" fetchpriority="low" decoding="async">`;
}

function renderTypewriter(
  text: string,
  cls: string,
  tag: "p" | "blockquote" = "p",
  cite = "",
  scrollFx = "fade-drift",
): string {
  const escaped = Seo.escapeHtml(text);
  const citeMarkup = cite ? `<cite>${Seo.escapeHtml(cite)}</cite>` : "";
  const body = tag === "blockquote" ? `&ldquo;${escaped}&rdquo;` : escaped;
  const rawAttr = tag === "blockquote" ? `\u201c${text}\u201d` : text;
  return `<${tag} class="${cls} tw-wrap" data-scroll-fx="${scrollFx}" data-typewriter="${Seo.escapeHtml(rawAttr)}"><span class="tw-box"><span class="tw-ghost">${body}</span><span class="tw-live" data-tw-live aria-hidden="true">${body}</span></span>${citeMarkup}</${tag}>`;
}

function renderTalisman(id: string, cls = "charm-float", style = ""): string {
  const item = WhispersData.findById(id);
  if (!item) return "";
  const styleAttr = style ? ` style="${style}"` : "";
  return `<button type="button" class="talisman-btn ${cls}"${styleAttr} data-whisper-id="${item.id}" aria-expanded="false" aria-controls="whisper-drawer" aria-label="${Seo.escapeHtml(item.label)}"><img src="${assetUrl(item.sticker)}" alt="" width="56" height="56" loading="lazy"><span class="talisman-note">${Seo.escapeHtml(item.caption)}</span></button>`;
}

function renderCornerStamps(): string {
  return `<header class="ink-corners">
    <div class="corner-stamp corner-stamp--right">
      <button type="button" class="ink-toggle ink-toggle--rabbit" data-action="toggle-lens" aria-pressed="false" aria-label="Toggle violet starlight veil">(\\_/)</button>
    </div>
  </header>`;
}

function renderFooter(isSubpage: boolean): string {
  return `<footer class="ink-colophon">
    <nav class="colophon-links" aria-label="Footer navigation">
      <a href="/privacy">privacy</a>
      <span class="colophon-sep" aria-hidden="true">&middot;</span>
      <a href="${isSubpage ? "/" : "#shore"}">${isSubpage ? "return to the path" : "back to shore"}</a>
      <span class="colophon-marks" aria-hidden="true">
        <span class="colophon-sep">&middot;</span>
        <span class="colophon-glyph">(\\_/) (o.o)</span>
        <span class="colophon-sep">&middot;</span>
        <span class="colophon-bin">01101100 01110101 01111000</span>
      </span>
    </nav>
  </footer>`;
}

function renderWhisperDrawer(): string {
  return `<aside id="whisper-drawer" class="whisper-drawer" data-whisper-drawer data-open="false" aria-hidden="true" inert aria-live="polite" aria-label="Painting whisper note">
    <img class="whisper-drawer-icon" data-whisper-icon src="/stickers/circuit-compass.svg" alt="" width="44" height="44" loading="lazy" decoding="async">
    <div>
      <div class="whisper-drawer-tag" data-whisper-tag>wonder // 22:22</div>
      <div class="whisper-drawer-title" data-whisper-title>down the rabbit hole</div>
      <p class="whisper-drawer-body" data-whisper-body></p>
    </div>
    <button type="button" class="whisper-close" data-action="close-whisper" tabindex="-1" aria-label="Close whisper note">&times;</button>
  </aside>`;
}

function renderShell(options: {
  readonly meta: Seo.PageMeta;
  readonly css: string;
  readonly entryScript: string;
  readonly body: string;
  readonly isSubpage?: boolean;
  readonly includeCanvasChrome?: boolean;
}): string {
  const headTags = Seo.buildHeadTags(ORIGIN, options.meta);

  const heroPreloads = options.includeCanvasChrome
    ? `<link rel="preload" href="${assetUrl("paintings/portal-monolith-mobile.avif")}" as="image" type="image/avif" media="(max-width: 640px)" fetchpriority="high">
    <link rel="preload" href="${assetUrl("paintings/portal-monolith.avif")}" as="image" type="image/avif" media="(min-width: 641px)" fetchpriority="high">
    <link rel="preload" href="${assetUrl("paintings/narrator-butterflies.avif")}" as="image" type="image/avif" media="(min-width: 641px)" fetchpriority="high">`
    : "";

  const margins = "";

  return `<!DOCTYPE html><html lang="en" data-theme="${SiteConfig.DEFAULT_THEME}" data-lens="${SiteConfig.DEFAULT_LENS}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="theme-color" content="#0c0e24"><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png"><link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest"><link rel="preload" href="/fonts/gaegu-normal-latin.woff2" as="font" type="font/woff2" crossorigin fetchpriority="high"><link rel="preload" href="/fonts/cormorant-garamond-normal-latin.woff2" as="font" type="font/woff2" crossorigin media="(min-width: 641px)"><link rel="preload" href="/fonts/silkscreen-normal-latin.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/space-mono-normal-latin.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/cormorant-garamond-italic-latin.woff2" as="font" type="font/woff2" crossorigin media="(min-width: 960px)">${compactHtmlMarkup(heroPreloads)}${compactHtmlMarkup(headTags)}<style>${options.css}</style><script>${PREPAINT_SCRIPT}</script><script type="module" src="${options.entryScript}" fetchpriority="low"></script></head><body><a class="skip-link" href="#main-content">Skip to painting</a><div class="stage-backdrop" aria-hidden="true"></div><div id="loska-stage" class="stage-host" aria-hidden="true"></div>${compactHtmlMarkup(renderCornerStamps())}${margins}<main id="main-content">${compactHtmlMarkup(options.body)}</main>${compactHtmlMarkup(renderFooter(Boolean(options.isSubpage)))}${options.includeCanvasChrome ? compactHtmlMarkup(renderWhisperDrawer()) : ""}</body></html>`;
}

function renderIndexBody(): string {
  const book = (id: string): string =>
    Seo.escapeHtml(CollageData.BOOK_VEILS.find((b) => b.id === id)?.text ?? "");
  const cur = (id: string): { title: string; note: string } => {
    const item = CuriositiesData.ITEMS.find((c) => c.id === id);
    return {
      title: Seo.escapeHtml(item?.title ?? ""),
      note: Seo.escapeHtml(item?.note ?? ""),
    };
  };
  const world = (id: string) => WorldsData.DOORWAYS.find((w) => w.id === id)!;

  // Pure non-interactive poetic mountain path stations (zero clicks, zero bullets, zero +/- codes; alternating B&W ink)
  const pathStations = [
    { label: "the summit", tone: "white", shift: "2%" },
    { label: "the threshold", tone: "black", shift: "-16%" },
    { label: "jacob's ladder", tone: "white", shift: "14%" },
    { label: "the narrow gate", tone: "black", shift: "-10%" },
    { label: "the shore", tone: "white", shift: "18%" },
    { label: "the mirror hall", tone: "black", shift: "-18%" },
    { label: "the deep", tone: "white", shift: "6%" },
  ] as const;
  const ladderNodes = pathStations
    .map(
      (station) =>
        `<span class="path-station path-station--${station.tone}" style="--rung-shift:${station.shift}" data-scroll-fx="descend">${Seo.escapeHtml(station.label)}</span>`,
    )
    .join("");

  const socialLinks = ProfileData.SOCIALS.map((social) => {
    const ext = social.external ? ' target="_blank" rel="noopener noreferrer"' : "";
    const ariaLabel = Seo.escapeHtml(`${social.label}: ${social.handle}`);
    return `<li><a class="bare-portal-link" href="${Seo.escapeHtml(social.href)}" aria-label="${ariaLabel}"${ext}><span>${Seo.escapeHtml(social.label.toLowerCase())} </span><em>${Seo.escapeHtml(social.handle)}</em></a></li>`;
  }).join("");

  const bible = cur("bible");
  const alchemist = cur("alchemist");
  const alice = cur("alice");
  const paradiseLost = cur("paradise-lost");
  const wrestle = cur("wrestle-with-god");
  const vergessene = cur("vergessene-kinder");
  const zarathustra = cur("zarathustra-aurelius");
  const wonderBooks = cur("wonder-craft-books");
  const windowArt = cur("window-of-art");
  const symbolic = cur("symbolic-alchemy");
  const sideProjects = cur("side-projects");
  const discipline = cur("discipline-passion");
  const training = cur("calisthenics-running");

  const wTooling = world("craft-tooling");
  const wNotes = world("symbolic-notes");
  const wCinema = world("living-cinema");
  const wCommunity = world("community");

  return `<div class="living-mural">
  <!-- STRATUM I: HEAVEN, INVERTED SKY-WHALES & THE PORTAL -->
  <section id="shore" class="dream-chamber stratum-heavens">
    <h1 class="sr-only">Dennis Loska</h1>
    <picture class="chamber-bg chamber-bg--lcp breath-plate" aria-hidden="true">
      <source srcset="${assetUrl("paintings/portal-monolith-mobile.avif")}" type="image/avif" media="(max-width: 640px)">
      <source srcset="${assetUrl("paintings/portal-monolith.avif")}" type="image/avif">
      <source srcset="${assetUrl("paintings/portal-monolith-mobile.webp")}" type="image/webp" media="(max-width: 640px)">
      <img data-breath-plate="0" src="${assetUrl("paintings/portal-monolith.webp")}" alt="" width="1024" height="640" fetchpriority="high" decoding="async">
    </picture>

    <!-- Authentic ghostly portrait of Dennis dissolved into the twilight mist -->
    <picture class="art-cutout cutout-narrator-bg"><source srcset="${assetUrl("paintings/narrator-butterflies.avif")}" type="image/avif"><img src="${assetUrl("paintings/narrator-butterflies.webp")}" alt="" width="640" height="360" fetchpriority="high" decoding="async"></picture>

    <!-- INVERTED SKY-WHALES swimming high across the heavens above Paradise! -->
    ${renderPlate("sky-whale-clouds", 620, 382, "cutout-mist cutout-whale-sky-ne", "", true)}
    ${renderPlate("white-whale", 540, 386, "cutout-mist cutout-whale-sky-sw", "", true)}

    <!-- Unique upside-down edge whisper & unique Scripture book curtains -->
    <p class="edge-upside" aria-hidden="true">i wanna live inside truth &middot; wach bleiben im freien Fall &middot; soli deo gloria</p>
    <p class="book-curtain book-curtain--nw" aria-hidden="true">${book("john-light")}</p>
    <p class="book-curtain book-curtain--ne book-curtain--black" aria-hidden="true">${book("st-john-night")}</p>

    <!-- Top-right Flaming Sword & Illuminated Codex Easter egg -->
    <button type="button" class="plate-relic cutout-sword-top charm-pulse" data-whisper-id="flaming-sword" aria-expanded="false" aria-controls="whisper-drawer" aria-label="Whisper from the Flaming Sword">
      <picture class="art-cutout cutout-screen cutout-sword-plate" aria-hidden="true">
        <source srcset="${assetUrl("paintings/flaming-sword-codex.avif")}" type="image/avif">
        <img src="${assetUrl("paintings/flaming-sword-codex.webp")}" alt="" width="540" height="450" loading="lazy" fetchpriority="low" decoding="async">
      </picture>
    </button>

    <!-- Seamless mist-dissolved collage plates (ZERO circular blobs!) -->
    ${renderPlate("radiant-cross-pixel", 460, 460, "cutout-screen cutout-cross-nw", "", true)}
    ${renderPlate("illuminated-scripture", 480, 384, "cutout-screen cutout-codex-se charm-float", "", true)}
    ${renderPlate("dither-acid-cloud", 520, 292, "cutout-dither cutout-acid-nw", "", true)}
    ${renderPlate("twilight-stag-mist", 540, 450, "cutout-mist cutout-stag-sw", "", true)}
    ${renderPlate("cyber-singularity", 460, 460, "cutout-screen cutout-cyber-se charm-float", "", true)}
    ${renderPlate("pixel-butterfly-spiral", 480, 400, "cutout-screen cutout-butterflies-mid", "", true)}

    ${renderSticker("doodle-web.svg", 220, 186, "st-web-nw")}
    ${renderSticker("pixel-vine.svg", 56, 150, "st-vine-left")}
    ${renderSticker("ichthys-fish.svg", 92, 48, "st-ichthys-w charm-float", "--tilt:-5deg")}
    ${renderSticker("olive-dove.svg", 96, 74, "st-dove-ne charm-float", "--tilt:-8deg")}
    ${renderSticker("terminal-monolith.svg", 64, 52, "st-term-mid charm-stepped", "--tilt:7deg")}
    ${renderSticker("sanctuary-candle.svg", 44, 72, "st-candle-sw charm-pulse", "--tilt:3deg")}
    ${renderSticker("alpha-omega.svg", 78, 44, "st-alpha-se", "--tilt:9deg")}
    ${renderSticker("doodle-stars-swarm.svg", 150, 116, "st-stars-top")}
    ${renderSticker("circuit-compass.svg", 64, 64, "st-compass-r charm-pulse", "--tilt:-10deg")}
    ${renderSticker("sound-ring.svg", 168, 168, "st-ring-c spiral-orbit")}
    ${renderSticker("pixel-star.svg", 72, 34, "st-star-tr")}
    ${renderSticker("crossed-ink-scribble.svg", 156, 62, "st-scribble-red")}
    ${renderSticker("pixel-cat.svg", 52, 42, "st-cat-t1", "--tilt:7deg")}

    <div class="scatter-letters" aria-hidden="true">
      <span class="sl sl--1 sl--white">d</span>
      <span class="sl sl--2 sl--white sl--up">e</span>
      <span class="sl sl--3 sl--black">n</span>
      <span class="sl sl--4 sl--white">n</span>
      <span class="sl sl--5 sl--white">i</span>
      <span class="sl sl--6 sl--black sl--up">s</span>
      <span class="sl sl--7 sl--black sl--up">l</span>
      <span class="sl sl--8 sl--white">o</span>
      <span class="sl sl--9 sl--black sl--up">s</span>
      <span class="sl sl--10 sl--white">k</span>
      <span class="sl sl--11 sl--black">a</span>
      <span class="sl sl--13 sl--black">einfach nur echt, nicht glatt</span>
      <span class="sl sl--14 sl--white">ordo ab chao // 22:22</span>
      <span class="sl sl--15 sl--white sl--up">narrow is the way</span>
    </div>

    <!-- Vertical manifesto: ONLY the offline text (zero lux in tenebris!) -->
    <p class="vertical-manifesto" aria-hidden="true">offline is the new peace</p>

    <div class="threshold-canvas-stage">
      <div class="spiral-sanctuary">
        <button type="button" class="center-spiral-relic" data-whisper-id="spiral-center" data-spiral-cycle="true" aria-expanded="false" aria-controls="whisper-drawer" aria-label="Whisper from the Center Spiral">
          <svg class="spiral-ring spiral-ring--outer spiral-orbit" viewBox="0 0 260 260" aria-hidden="true">
            <defs>
              <path id="outerSpiralTrack" d="M 130, 130 m -102, 0 a 102,102 0 1,1 204,0 a 102,102 0 1,1 -204,0"/>
            </defs>
            <text><textPath href="#outerSpiralTrack">d &middot; e &middot; n &middot; n &middot; i &middot; s &nbsp;&nbsp;&middot;&nbsp;&nbsp; still small voice &nbsp;&nbsp;&middot;&nbsp;&nbsp; l &middot; o &middot; s &middot; k &middot; a &nbsp;&nbsp;&middot;&nbsp;&nbsp; soli deo gloria &nbsp;&nbsp;&middot;</textPath></text>
          </svg>
          <svg class="spiral-ring spiral-ring--inner spiral-orbit-rev" viewBox="0 0 190 190" aria-hidden="true">
            <defs>
              <path id="innerSpiralTrack" d="M 95, 95 m -66, 0 a 66,66 0 1,1 132,0 a 66,66 0 1,1 -132,0"/>
            </defs>
            <text><textPath href="#innerSpiralTrack">ordo ab chao &middot; create more &middot; consume less &middot; offline is peace &middot;</textPath></text>
          </svg>
          <img class="spiral-core-sigil charm-pulse" src="${assetUrl("stickers/cyber-singularity.svg")}" alt="" width="56" height="56" decoding="async">
        </button>
        <p class="spiral-mantra" data-spiral-mantra aria-live="polite">in the beginning was the word</p>
        <p class="abc-stamp" aria-hidden="true">${Seo.escapeHtml(CollageData.BINARY_SECRET_STAMP)}</p>
      </div>

      <!-- Freely scattered ASCII note & 4 scattered relics (NOT a grouped bottom bar!) -->
      <div class="threshold-relic-field">
        <button type="button" class="ascii-sign-btn" data-action="follow-rabbit" aria-pressed="false">
          <span class="ascii-sign-box">+-----------------------+
| delete the feed &amp;     |
| go climb a mountain   |
+-----------------------+
  (\\_/) ||
  (o.o) ||</span>
          <span class="ascii-sign-hint" data-rabbit-text>${Seo.escapeHtml(ProfileData.HERO.rabbitHint)}</span>
        </button>
      </div>
    </div>

    <!-- Clickable charms scattered freely at irregular coordinates across Stratum I -->
    ${renderTalisman("open-codex", "charm-float relic-pin rp-s1-1", "--tilt:-6deg")}
    ${renderTalisman("ichthys-sign", "charm-float relic-pin rp-s1-2", "--tilt:7deg")}
    ${renderTalisman("looking-glass", "charm-float relic-pin rp-s1-3", "--tilt:-4deg")}
    ${renderTalisman("constellation-hjkl", "charm-stepped relic-pin rp-s1-4", "--tilt:5deg")}

    <div class="mirror-footer-whisper">
      <span class="mirrored-line" aria-hidden="true">the silence of the sky waits above the mountain</span>
      <span class="relic-counter" data-relic-count aria-live="polite">0 / 26 relics awakened</span>
      <span class="mirror-clock" aria-hidden="true">21:12</span>
    </div>
  </section>

  <!-- STRATUM II: PARADISE & EXPULSION (Thomas Cole 1828, East of Eden, free-floating vertical & diagonal notes) -->
  <section id="origins" class="dream-chamber stratum-eden">
    <h2 class="sr-only">${Seo.escapeHtml(ProfileData.ORIGINS.heading)}</h2>
    <picture class="chamber-bg breath-plate" aria-hidden="true">
      <source srcset="${assetUrl("paintings/cole-expulsion-eden-mobile.avif")}" type="image/avif" media="(max-width: 640px)">
      <source srcset="${assetUrl("paintings/cole-expulsion-eden.avif")}" type="image/avif">
      <img data-breath-plate="1" src="${assetUrl("paintings/cole-expulsion-eden.webp")}" alt="" width="1280" height="800" loading="lazy" fetchpriority="low" decoding="async">
    </picture>

    <!-- Wide mist-dissolved classics & Luna/Void pieces (ZERO circular cutouts!) -->
    ${renderPlate("sky-whale-storm", 600, 370, "cutout-mist cutout-eden-whale", "", true, "emerge")}
    ${renderPlate("bread-wine-twilight", 500, 500, "cutout-mist cutout-eden-bread", "", true, "emerge")}
    ${renderPlate("classic-friedrich-moon", 520, 416, "cutout-mist cutout-eden-friedrich", "", true)}
    ${renderPlate("classic-dore-paradise-descent", 480, 598, "cutout-xerox cutout-eden-dore", "", true)}
    ${renderPlate("clever-crow-cake", 520, 292, "cutout-mist cutout-eden-crow")}
    ${renderPlate("lost-sheep", 520, 292, "cutout-mist cutout-eden-sheep")}
    ${renderPlate("ancient-oak-roots", 520, 292, "cutout-mist cutout-eden-oak")}
    ${renderPlate("void-cosmic-prism", 480, 270, "cutout-screen cutout-eden-prism")}

    <!-- 5 unique animated hand-drawn Vortex sprites (ZERO repeated SVGs!) -->
    ${renderGif("vortex-white-chapel.webp", 56, 56, "st-ed-1", "--tilt:6deg")}
    ${renderGif("vortex-hanging-stars.webp", 64, 64, "st-ed-2", "--tilt:-4deg")}
    ${renderGif("vortex-drawn-flowers.webp", 58, 58, "st-ed-3", "--tilt:5deg")}
    ${renderGif("vortex-purple-spiral.webp", 86, 86, "st-ed-4")}
    ${renderGif("vortex-olive-branch.webp", 52, 88, "st-vine-right", "--tilt:-5deg")}

    <!-- Unique Milton & Aurelius book veils (NEVER duplicated!) -->
    <p class="book-curtain book-curtain--ne book-curtain--black" aria-hidden="true">${book("milton-light")}</p>
    <p class="book-curtain book-curtain--sw-upside" aria-hidden="true">${book("aurelius-soul")}</p>

    <div class="scatter-letters scatter-letters--chamber" aria-hidden="true">
      <span class="sl sl-c1 sl--white">e</span>
      <span class="sl sl-c2 sl--white sl--up">d</span>
      <span class="sl sl-c3 sl--black">e</span>
      <span class="sl sl-c4 sl--black sl--up">n</span>
      <span class="sl sl-c6 sl--black">narrator, calm down &middot; east of eden</span>
      <span class="sl sl-c7 sl--white sl--up">solve et coagula</span>
    </div>

    <!-- Pure free-form painterly writing: independent vertical, diagonal, black & muted-white notes (ZERO titles, ZERO cards!) -->
    <div class="mural-flow mural-flow--eden">
      <p class="free-ink free-ink--origin-a" data-scroll-fx="descend">${Seo.escapeHtml(ProfileData.ORIGINS.paragraphs[0]!)}</p>
      <p class="free-ink free-ink--vertical" aria-hidden="true">no car radio &middot; sitting with the rattle &middot; Fruechte, nicht Wuensche</p>
      <p class="free-ink free-ink--origin-b" data-scroll-fx="fade-drift">${Seo.escapeHtml(ProfileData.ORIGINS.paragraphs[1]!)}</p>

      <!-- Free-floating untitled literary ghosts woven straight into the twilight cliffs -->
      <div class="free-margin-cluster free-margin-cluster--eden">
        <p class="ghost-note ghost-note--serif" data-scroll-fx="descend">${bible.note}</p>
        <p class="ghost-note ghost-note--vertical-side" data-scroll-fx="fade-drift">${alchemist.note}</p>
        <p class="ghost-note ghost-note--dark-glow" data-scroll-fx="turn">${alice.note}</p>
        <p class="ghost-note ghost-note--mono" data-scroll-fx="fade-drift">${paradiseLost.note}</p>
        <p class="ghost-note ghost-note--tilted-hand" data-scroll-fx="descend">${vergessene.note}</p>
        <p class="ghost-note ghost-note--faint" data-scroll-fx="turn">${wrestle.note}</p>
      </div>

      <p class="free-ink free-ink--origin-d" data-scroll-fx="fade-drift">${Seo.escapeHtml(ProfileData.ORIGINS.paragraphs[3]!)}</p>
    </div>

    <!-- 5 unique clickable relics tucked organically across the cliffs and shadows -->
    ${renderTalisman("bread-and-wine", "charm-pulse relic-pin rp-s2-1", "--tilt:-5deg")}
    ${renderTalisman("clever-crow", "charm-pulse relic-pin rp-s2-2", "--tilt:4deg")}
    ${renderTalisman("paint-lamb", "charm-float relic-pin rp-s2-3", "--tilt:-7deg")}
    ${renderTalisman("ancient-tree", "charm-float relic-pin rp-s2-4", "--tilt:6deg")}
    ${renderTalisman("portal-bunny", "charm-pulse relic-pin rp-s2-5", "--tilt:-4deg")}
  </section>

  <!-- STRATUM III: BIERSTADT CATHEDRAL MOUNTAIN ASCENDING TOWARD PARADISE -->
  <section id="ascent" class="dream-chamber stratum-mountain">
    <h2 class="sr-only">The Mountain Path</h2>
    <picture class="chamber-bg breath-plate" aria-hidden="true">
      <source srcset="${assetUrl("paintings/bierstadt-paradise-mountain.avif")}" type="image/avif">
      <img data-breath-plate="2" src="${assetUrl("paintings/bierstadt-paradise-mountain.webp")}" alt="" width="1280" height="800" loading="lazy" decoding="async">
    </picture>

    ${renderPlate("classic-dore-jacob", 520, 646, "cutout-xerox cutout-mt-dore")}
    ${renderPlate("prophet-harp-void", 560, 420, "cutout-mist cutout-mt-harp", "", true, "emerge")}
    ${renderPlate("alps-road-bike", 520, 292, "cutout-mist cutout-mt-bike")}
    ${renderPlate("narrow-gate", 520, 292, "cutout-mist cutout-mt-gate")}
    ${renderPlate("great-fish", 520, 325, "cutout-mist cutout-mt-fish")}

    <!-- 5 unique animated Vortex sprites -->
    ${renderGif("vortex-whirling-sun.webp", 74, 74, "st-ouroboros")}
    ${renderGif("vortex-purple-sword.webp", 48, 84, "st-sword-asc", "--tilt:-10deg")}
    ${renderGif("vortex-blue-butterfly.webp", 56, 44, "st-bfly-asc", "--tilt:10deg")}
    ${renderGif("vortex-drawn-halo.webp", 88, 52, "st-ink-asc", "--tilt:-6deg")}
    ${renderGif("vortex-angemon.webp", 64, 64, "st-angemon-asc", "--tilt:4deg")}

    <!-- Unique Matthew, Elijah & Dostoevsky voices -->
    <p class="book-curtain book-curtain--nw book-curtain--black" aria-hidden="true">${book("matthew-gate")}</p>
    <p class="book-curtain book-curtain--se-upside" aria-hidden="true">${book("elijah-voice")}</p>

    <div class="scatter-letters scatter-letters--chamber" aria-hidden="true">
      <span class="sl sl-a1 sl--white">r</span>
      <span class="sl sl-a2 sl--white sl--up">i</span>
      <span class="sl sl-a3 sl--black">d</span>
      <span class="sl sl-a4 sl--black">g</span>
      <span class="sl sl-a5 sl--white sl--up">e</span>
      <span class="sl sl-a7 sl--black sl--up">as above, so below &middot; sow silicon seeds</span>
    </div>

    <!-- Mid-section meditation above the mountain path: staying human & inviting the Spirit of God in the age of AI -->
    <div class="mid-alchemy-prose">
      ${renderTypewriter(
        "In the age of the machine, I do not care about out-computing silicon. What matters to me is staying fiercely human: cultivating conscience, inviting the Spirit of God into ordinary breath, and growing into who I was actually made to be instead of getting hollowed out by comfort.",
        "free-ink free-ink--humanity",
        "p",
        "",
        "descend",
      )}
    </div>

    <div class="mountain-stage">
      <!-- Pure non-clickable alternating black & white poetic mountain stations (no bullets, no +/- codes!) -->
      <div class="spine-river">
        <svg class="spine-svg-thread" viewBox="0 0 260 640" preserveAspectRatio="none" aria-hidden="true">
          <path d="M130 24 C178 96 76 168 148 240 C208 300 72 372 138 450 C190 512 88 576 130 624" fill="none" stroke="rgba(242,240,247,0.22)" stroke-width="1.3" stroke-dasharray="5 9"/>
        </svg>
        <div class="spine-rungs">${ladderNodes}</div>
      </div>

      <!-- Free-flowing mountain, endurance & silicon-seed whispers on the dark ridge -->
      <div class="mountain-free-ink">
        <blockquote class="free-epigraph" data-scroll-fx="descend">&ldquo;${book("dostoevsky-responsible")}&rdquo;<cite>Fyodor Dostoevsky, The Brothers Karamazov</cite></blockquote>
        <p class="free-ink free-ink--sacrifice" data-scroll-fx="turn">Sacrifice is a contract with your future self. <span>reduce suffering through suffering into the void.</span></p>
        <p class="free-ink free-ink--origin-c" data-scroll-fx="fade-drift">${Seo.escapeHtml(ProfileData.ORIGINS.paragraphs[2]!)}</p>
        <p class="ghost-note ghost-note--mono-right" data-scroll-fx="descend">${training.note}</p>
        <p class="ghost-note ghost-note--faint-left" data-scroll-fx="fade-drift">I never want the machine speaking in my place. I bring the raw essence of my own soul to the dialogue, speak my truth into being, and sow silicon seeds that carry living meaning back into real soil.</p>
      </div>
    </div>

    <!-- 4 scattered clickable relics along lake, ridge, and summit -->
    ${renderTalisman("alps-bike", "charm-stepped relic-pin rp-s3-1", "--tilt:6deg")}
    ${renderTalisman("great-fish", "charm-float relic-pin rp-s3-2", "--tilt:-5deg")}
    ${renderTalisman("narrow-gate", "charm-pulse relic-pin rp-s3-3", "--tilt:4deg")}
    ${renderTalisman("tree-of-life", "charm-float relic-pin rp-s3-4", "--tilt:-3deg")}
  </section>

  <!-- STRATUM IV: DORNENWALD THORNY BRIAR FOREST (Telos #3 void tangled briars + wild pale roses + one Donnie Darko sky eye!) -->
  <section id="ethos" class="dream-chamber stratum-forest">
    <h2 class="sr-only">Through the Thorny Forest</h2>
    <picture class="chamber-bg breath-plate" aria-hidden="true">
      <source srcset="${assetUrl("paintings/dornenwald-briars-bg.avif")}" type="image/avif">
      <img data-breath-plate="3" src="${assetUrl("paintings/dornenwald-briars-bg.webp")}" alt="" width="1280" height="720" loading="lazy" fetchpriority="low" decoding="async">
    </picture>

    <!-- All seamlessly dissolved into the thorny twilight, including one quiet Donnie Darko-ish eye in the clouds -->
    ${renderPlate("darko-eye-void", 560, 340, "cutout-mist cutout-for-darko-eye", "", true, "emerge")}
    ${renderPlate("dornenwald-purple", 520, 520, "cutout-mist cutout-for-knight", "", true, "emerge")}
    ${renderPlate("dornenwald-pilgrim-void", 560, 340, "cutout-mist cutout-for-pilgrim")}
    ${renderPlate("classic-martin-expulsion", 560, 392, "cutout-xerox cutout-for-martin")}
    ${renderPlate("briar-rose-codex", 520, 340, "cutout-mist cutout-for-codex")}
    ${renderPlate("classic-durer-melencolia", 460, 584, "cutout-xerox cutout-for-melencolia")}
    ${renderPlate("classic-durer-knight", 460, 590, "cutout-xerox cutout-for-durer")}
    ${renderPlate("classic-briar-rose", 480, 630, "cutout-xerox cutout-for-briar")}
    ${renderPlate("classic-soria-moria", 640, 424, "cutout-mist cutout-for-soria")}

    <!-- Unique hand-drawn stickers + 5 unique animated Vortex sprites -->
    ${renderSticker("ink-hands.svg", 210, 105, "st-hands-mid")}
    ${renderSticker("shepherd-staff.svg", 38, 66, "st-puz-2", "--tilt:14deg")}
    ${renderGif("vortex-drawn-plant.webp", 56, 56, "st-crown-mid", "--tilt:-10deg")}
    ${renderGif("vortex-orbit-loop.webp", 98, 60, "st-spiral-mid")}
    ${renderGif("vortex-digivice.webp", 52, 52, "st-vis-1", "--tilt:6deg")}
    ${renderGif("vortex-dancing-stars.webp", 86, 86, "st-vis-stars")}
    ${renderGif("vortex-dangling-cross.webp", 52, 52, "st-for-cross", "--tilt:-4deg")}

    <p class="book-curtain book-curtain--nw book-curtain--black" aria-hidden="true">${book("psalm-deep")}</p>
    <p class="book-curtain book-curtain--ne book-curtain--upside" aria-hidden="true">${book("boehme-silence")}</p>
    <p class="book-curtain book-curtain--sw" aria-hidden="true">${book("jung-german-tree")}</p>

    <div class="scatter-letters scatter-letters--chamber" aria-hidden="true">
      <span class="sl sl-v1 sl--white">v</span>
      <span class="sl sl-v2 sl--black sl--up">i</span>
      <span class="sl sl-v3 sl--black">g</span>
      <span class="sl sl-v4 sl--white">i</span>
      <span class="sl sl-v5 sl--white sl--up">l</span>
      <span class="sl sl-v7 sl--white">step straight through the briars</span>
      <span class="sl sl-v8 sl--black sl--up">neovim, btw</span>
    </div>

    <!-- Every single voice is structurally unique - ZERO repeated card patterns, ZERO titles! -->
    <div class="mural-flow mural-flow--forest">
      <p class="forest-graffiti-mono" data-scroll-fx="descend">I used to use Neovim, by the way. Now I orchestrate agents like a general, turning voice, taste, and sharp intention into tangible, meaningful, beautiful outcomes without bloat.</p>

      <p class="forest-vertical-gold" aria-hidden="true">the knight only conquers the abyss by stepping straight into the thorns</p>

      <p class="forest-serif-drift" data-scroll-fx="fade-drift">${Seo.escapeHtml(ProfileData.PILLARS[2]!.body)} <span>${windowArt.note}</span></p>

      <p class="forest-whisper-black" data-scroll-fx="turn">${zarathustra.note} ${wonderBooks.note}</p>

      <p class="forest-raw-hand" data-scroll-fx="descend">${Seo.escapeHtml(ProfileData.PILLARS[1]!.body)} ${symbolic.note}</p>

      <p class="forest-side-note" data-scroll-fx="fade-drift">${sideProjects.note} ${discipline.note} ${Seo.escapeHtml(ProfileData.PILLARS[3]!.body)}</p>
    </div>

    <p class="edge-upside edge-upside--bottom" aria-hidden="true">where you tend a rose, a thistle cannot grow &middot; patience and quiet diligence</p>

    <!-- 4 scattered relics tucked in the branches and clearing -->
    ${renderTalisman("thorns-forest", "charm-pulse relic-pin rp-s4-1", "--tilt:-6deg")}
    ${renderTalisman("radiant-cross", "charm-pulse relic-pin rp-s4-2", "--tilt:5deg")}
    ${renderTalisman("golden-harp", "charm-pulse relic-pin rp-s4-3", "--tilt:-4deg")}
    ${renderTalisman("prism-truth", "charm-float relic-pin rp-s4-4", "--tilt:7deg")}
  </section>

  <!-- STRATUM V: VIOLET TWILIGHT DESERT & AI ALCHEMY (Melting purple-cobalt dunes + Silicon Seed + Alchemist quote + brass hourglass!) -->
  <section id="worlds" class="dream-chamber stratum-desert">
    <h2 class="sr-only">The Desert Horizon</h2>
    <picture class="chamber-bg breath-plate" aria-hidden="true">
      <source srcset="${assetUrl("paintings/violet-desert-dusk-bg.avif")}" type="image/avif">
      <img data-breath-plate="4" src="${assetUrl("paintings/violet-desert-dusk-bg.webp")}" alt="" width="1280" height="720" loading="lazy" decoding="async">
    </picture>

    <!-- Telos #3 void benchmark & museum nocturnal masterpieces (Silicon Seed replaces labyrinth!) -->
    ${renderPlate("hourglass-void-books", 560, 340, "cutout-mist cutout-des-hourglass", "", true, "emerge")}
    ${renderPlate("silicon-seed-void", 560, 340, "cutout-mist cutout-des-seed", "", true, "emerge")}
    ${renderPlate("classic-merson-desert", 560, 404, "cutout-mist cutout-des-merson")}
    ${renderPlate("classic-martin-creation", 560, 384, "cutout-xerox cutout-des-creation")}
    ${renderPlate("solitary-candle-cliff", 520, 340, "cutout-mist cutout-des-candle")}

    <!-- Unique neon ribbon + 5 unique animated Vortex sprites -->
    ${renderSticker("neon-ribbon.svg", 220, 124, "st-des-ribbon charm-float")}
    ${renderGif("vortex-ocarina.webp", 56, 56, "st-des-compass", "--tilt:-8deg")}
    ${renderGif("vortex-white-candle.webp", 42, 96, "st-des-ring")}
    ${renderGif("vortex-navi.webp", 56, 49, "st-des-crow", "--tilt:-6deg")}
    ${renderGif("vortex-drawn-jupyter.webp", 78, 78, "st-des-stars")}
    ${renderGif("vortex-loewenzahn.webp", 52, 104, "st-vine-left")}

    <!-- Unique Eckhart, Carroll & Enoch veils -->
    <p class="book-curtain book-curtain--nw" aria-hidden="true">${book("eckhart-eye")}</p>
    <p class="book-curtain book-curtain--ne book-curtain--black" aria-hidden="true">${book("carroll-mist")}</p>
    <p class="book-curtain book-curtain--se-upside" aria-hidden="true">${book("enoch-water")}</p>

    <div class="scatter-letters scatter-letters--chamber" aria-hidden="true">
      <span class="sl sl-d1 sl--white">d</span>
      <span class="sl sl-d2 sl--white sl--up">u</span>
      <span class="sl sl-d3 sl--black">s</span>
      <span class="sl sl-d4 sl--black">t</span>
      <span class="sl sl-d5 sl--white sl--up">solid stone becomes sand becomes water</span>
      <span class="sl sl-d6 sl--white">own nothing. build like it matters anyway.</span>
    </div>

    <!-- Unstructured doorways, Paulo Coelho's Alchemist quote (typewriter!) & AI-as-Alchemy Philosopher's Stone prose -->
    <div class="mural-flow mural-flow--desert">
      ${renderTypewriter(
        CollageData.BOOK_VEILS.find((b) => b.id === "alchemist-future")?.text ?? "",
        "free-epigraph free-epigraph--alchemist",
        "blockquote",
        "Paulo Coelho, The Alchemist",
        "descend",
      )}

      <p class="desert-alchemy-prose" data-scroll-fx="fade-drift">Working with language models feels like an old alchemical tale in new glass. I bring the raw essence of my soul to the dialogue, speak vision into form, and watch meaning transfigure. The temptation is always chasing artificial gold from the machine, yet the real philosopher's stone is only ever found by refining the gold already hidden within.</p>

      ${renderTypewriter(
        "not artificial gold from the machine, but gold refined within the soul.",
        "desert-gold-whisper",
        "p",
        "",
        "turn",
      )}

      <div class="wild-door wild-door--tooling" data-scroll-fx="descend">
        <a class="bare-door-link" href="${Seo.escapeHtml(wTooling.href ?? "https://github.com/DennisLoska")}" target="_blank" rel="noopener noreferrer">github.com/DennisLoska -&gt;</a>
        <p>${Seo.escapeHtml(wTooling.summary)}</p>
      </div>

      <p class="wild-door wild-door--notes" data-scroll-fx="fade-drift">${Seo.escapeHtml(wNotes.summary)}</p>

      <p class="wild-door wild-door--cinema" data-scroll-fx="turn">${Seo.escapeHtml(wCinema.summary)}</p>

      <p class="wild-door wild-door--community" data-scroll-fx="descend">${Seo.escapeHtml(wCommunity.summary)}</p>
    </div>

    <!-- 4 scattered relics drifting across sand and ruins -->
    ${renderTalisman("cyber-singularity", "charm-float relic-pin rp-s5-1", "--tilt:-5deg")}
    ${renderTalisman("sanctuary-candle", "charm-pulse relic-pin rp-s5-2", "--tilt:3deg")}
    ${renderTalisman("cassette-sacrifice", "charm-pulse relic-pin rp-s5-3", "--tilt:-7deg")}
    ${renderTalisman("pixel-snail", "charm-stepped relic-pin rp-s5-4", "--tilt:4deg")}
  </section>

  <!-- STRATUM VI: DRAMATIC VIOLET PRIMORDIAL OCEAN (Melting purple storm sky & crashing midnight waves - clean inbox farewell!) -->
  <section id="depths" class="dream-chamber stratum-abyss">
    <h2 class="sr-only">${Seo.escapeHtml(ProfileData.CONTACT.heading)}</h2>
    <picture class="chamber-bg breath-plate" aria-hidden="true">
      <source srcset="${assetUrl("paintings/violet-tempest-ocean-bg.avif")}" type="image/avif">
      <img data-breath-plate="5" src="${assetUrl("paintings/violet-tempest-ocean-bg.webp")}" alt="" width="1280" height="720" loading="lazy" decoding="async">
    </picture>

    <!-- Crashing void ocean swells, half-submerged sea serpent, Inferno depths & Olive Dove sanctuary (ZERO whales down here!) -->
    ${renderPlate("serpent-wave-void", 600, 360, "cutout-mist cutout-aby-serpent", "", true, "emerge")}
    ${renderPlate("storm-light-sea-void", 600, 360, "cutout-mist cutout-aby-stormlight")}
    ${renderPlate("classic-delacroix-dante", 540, 416, "cutout-mist cutout-aby-dante")}
    ${renderPlate("classic-dore-inferno-lucifer", 520, 418, "cutout-xerox cutout-aby-inferno")}
    ${renderPlate("classic-rembrandt-galilee", 500, 622, "cutout-mist cutout-aby-galilee")}
    ${renderPlate("olive-dove-sanctuary", 560, 340, "cutout-mist cutout-aby-dove", "", true, "emerge")}

    <!-- Unique black heart + 2 unique animated Vortex sprites -->
    ${renderSticker("black-heart-cabochon.svg", 46, 42, "st-curtain-heart charm-pulse")}
    ${renderGif("vortex-white-moon.webp", 54, 54, "st-curt-3")}
    ${renderGif("vortex-dove-star.webp", 82, 79, "st-curt-stars")}

    <p class="book-curtain book-curtain--nw" aria-hidden="true">${book("dante-stars")}</p>
    <p class="book-curtain book-curtain--ne book-curtain--black book-curtain--upside" aria-hidden="true">${book("karamazov-stars")}</p>

    <div class="scatter-letters scatter-letters--chamber" aria-hidden="true">
      <span class="sl sl-w1 sl--white">s</span>
      <span class="sl sl-w2 sl--white sl--up">t</span>
      <span class="sl sl-w3 sl--black">e</span>
      <span class="sl sl-w4 sl--black">l</span>
      <span class="sl sl-w5 sl--white sl--up">l</span>
      <span class="sl sl-w6 sl--white">e</span>
      <span class="sl sl-w7 sl--black sl--up">e quindi uscimmo a riveder le stelle</span>
    </div>

    <!-- 3 remaining relics drifting asymmetrically across the deep water (NEVER a flat row!) -->
    ${renderTalisman("olive-dove", "charm-float relic-pin rp-s6-1", "--tilt:-6deg")}
    ${renderTalisman("cobalt-bear", "charm-float relic-pin rp-s6-2", "--tilt:5deg")}
    ${renderTalisman("alpha-omega", "charm-pulse relic-pin rp-s6-3", "--tilt:-4deg")}

    <div id="contact" class="farewell-altar" data-scroll-fx="descend">
      <p class="farewell-lead">${Seo.escapeHtml(ProfileData.CONTACT.body)}</p>
      <ul class="bare-socials" aria-label="Contact and social portals">${socialLinks}</ul>
    </div>
  </section>
  </div>`;
}

function renderPrivacyBody(): string {
  return `<section class="canvas-frame subpage">
    <p class="crimson-scrawl">p r i v a c y &middot; n o t h i n g &nbsp; t o &nbsp; s e e &nbsp; h e r e</p>
    <h1>Privacy by absence.</h1>
    <p>Congratulations, you wandered into the only legal paragraph in the whole painting. There are zero trackers here, zero cookies, zero analytics pixels, and zero popups begging for your email.</p>
    <div class="subpage-note">
      <h2>What I refuse to know about you</h2>
      <ul class="subpage-list">
        <li><strong>Zero tracking:</strong> I do not know who you are, how long you stared at the whale, or how many relics you clicked. Honestly, that feels healthier for both of us.</li>
        <li><strong>One tiny local switch:</strong> Your twilight veil preference lives strictly in your browser's <code>localStorage</code> under <code>loska.state.v1</code> and never leaves your machine.</li>
        <li><strong>Self-hosted everything:</strong> All fonts, artworks, sprites, stylesheets, and scripts are served straight from this origin.</li>
        <li><strong>Cloudflare at the front door:</strong> This static page sits behind Cloudflare for speed and DDoS protection, which handles standard technical request metadata (like your IP address) at the edge so the site actually loads.</li>
        <li><strong>Direct email:</strong> If you write to <a href="mailto:${Seo.escapeHtml(SiteConfig.AUTHOR.email)}">${Seo.escapeHtml(SiteConfig.AUTHOR.email)}</a>, I will read it like a normal human being and not feed it into a marketing funnel.</li>
      </ul>
    </div>
    <nav class="subpage-actions" aria-label="Return navigation">
      <a class="ink-action ink-action--gold" href="/">return to the path -&gt;</a>
    </nav>
  </section>`;
}

function renderNotFoundBody(): string {
  return `<section class="canvas-frame subpage">
    <p class="crimson-scrawl">4 0 4 &middot; d o w n &nbsp; t h e &nbsp; w r o n g &nbsp; h a l l w a y</p>
    <h1>This hallway leads nowhere.</h1>
    <p class="not-found-rabbit" aria-hidden="true">(\\_/) (o.o)</p>
    <p>You wandered past the edge of the canvas. Even Alice eventually stepped back through the looking glass onto dry shore.</p>
    <nav class="subpage-actions" aria-label="Return navigation">
      <a class="ink-action ink-action--gold" href="/">return to the path -&gt;</a>
      <a class="ink-action" href="/#origins">down the rabbit hole</a>
    </nav>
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
    raw[y * stride] = 0;
    for (let x = 0; x < width; x++) {
      const dx = (x - width * 0.65) / (width * 0.5);
      const dy = (y - height * 0.42) / (height * 0.65);
      const glow = Math.max(0, 1 - (dx * dx + dy * dy));
      setPx(x, y, Math.round(12 + glow * 48), Math.round(14 + glow * 44), Math.round(36 + glow * 86));
    }
  }
  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width, false);
  ihdrView.setUint32(4, height, false);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const compressed = deflateSync(raw, { level: 9 });
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const chunks = [
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", new Uint8Array(compressed)),
    pngChunk("IEND", new Uint8Array(0)),
  ];
  const png = new Uint8Array(chunks.reduce((s, c) => s + c.length, 0));
  let offset = 0;
  for (const c of chunks) {
    png.set(c, offset);
    offset += c.length;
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
  return { width: view.getUint32(16, false), height: view.getUint32(20, false) };
}

function generateOgCardPng(outPath: string): void {
  const candidates = [
    process.env.CHROMIUM_PATH,
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
  ].filter((p): p is string => Boolean(p && existsSync(p)));

  const chromium = candidates[0];
  const paintingWebp = path.join(ROOT, "assets", "paintings", "portal-monolith.webp");
  if (chromium && existsSync(paintingWebp)) {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "loska-og-"));
    try {
      const fontsDir = path.join(ROOT, "assets", "fonts");
      const htmlPath = path.join(tmpDir, "og.html");
      const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><style>
@font-face{font-family:"Cormorant Garamond";src:url("file://${path.join(fontsDir, "cormorant-garamond-normal-latin.woff2")}") format("woff2");font-weight:300 600;}
@font-face{font-family:"Gaegu";src:url("file://${path.join(fontsDir, "gaegu-normal-latin.woff2")}") format("woff2");}
html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#0c0e24;color:#f8f4ff;position:relative;}
.bg{position:absolute;inset:0;width:1200px;height:630px;object-fit:cover;}
.scrim{position:absolute;inset:0;background:linear-gradient(108deg,rgba(10,12,32,0.82) 0%,rgba(10,12,32,0.44) 55%,rgba(10,12,32,0.22) 100%);}
.wrap{position:relative;z-index:2;padding:74px 82px;display:flex;flex-direction:column;justify-content:space-between;height:482px;}
.eyebrow{font-family:"Gaegu",sans-serif;font-size:28px;letter-spacing:0.22em;color:#8ef7ff;}
h1{margin:0;font-family:"Cormorant Garamond",serif;font-weight:400;font-size:84px;line-height:1.02;letter-spacing:0.08em;}
.sub{font-family:"Gaegu",sans-serif;font-size:34px;color:#ffe094;}
.foot{font-family:"Gaegu",sans-serif;font-size:28px;letter-spacing:0.14em;color:#f5b8fa;}
</style></head><body>
<img class="bg" src="file://${paintingWebp}" alt="">
<div class="scrim"></div>
<div class="wrap">
  <div class="eyebrow">void &middot; vision !! &middot; berlin</div>
  <div><h1>DENNIS LOSKA</h1><div class="sub">living painting &middot; quiet local-first software &middot; wonder</div></div>
  <div class="foot">dennisloska.com &middot; loska.dev &nbsp; (\\_/)</div>
</div></body></html>`;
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
        const dims = readPngDimensions(readFileSync(outPath));
        if (dims && dims.width === 1200 && dims.height === 630) return;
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

  mkdirSync(path.join(DIST, "fonts"), { recursive: true });
  mkdirSync(path.join(DIST, "paintings"), { recursive: true });
  mkdirSync(path.join(DIST, "stickers"), { recursive: true });
  mkdirSync(path.join(DIST, "gifs"), { recursive: true });
  mkdirSync(path.join(DIST, "icons"), { recursive: true });

  cpSync(path.join(ROOT, "assets", "fonts"), path.join(DIST, "fonts"), { recursive: true });
  cpSync(path.join(ROOT, "assets", "paintings"), path.join(DIST, "paintings"), { recursive: true });
  cpSync(path.join(ROOT, "assets", "stickers"), path.join(DIST, "stickers"), { recursive: true });
  cpSync(path.join(ROOT, "assets", "gifs"), path.join(DIST, "gifs"), { recursive: true });
  cpSync(path.join(ROOT, "assets", "icons", "favicon.svg"), path.join(DIST, "icons", "favicon.svg"));

  const brandDir = path.join(ROOT, "assets", "brand");
  for (const iconFile of [
    "favicon.ico",
    "favicon-16x16.png",
    "favicon-32x32.png",
    "icon-64.png",
    "apple-touch-icon.png",
    "icon-192.png",
    "icon-512.png",
    "favicon.png",
  ]) {
    cpSync(path.join(brandDir, iconFile), path.join(DIST, iconFile));
  }

  generateOgCardPng(path.join(DIST, "og-card.png"));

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
    includeCanvasChrome: true,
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
      description: "Page not found. Return to the path on dennisloska.com.",
      noIndex: true,
    },
    css,
    entryScript,
    body: renderNotFoundBody(),
    isSubpage: true,
  });

  if (process.env.LOSKA_PUBLISH_CV === "1") {
    const cvCss = minifyCss(readFileSync(path.join(ROOT, "assets", "styles", "cv.css"), "utf8"));
    const cvHtml = CvPage.render(ORIGIN, cvCss, assetUrl(CvPage.PORTRAIT_ASSET));
    CvDocuments.copyTo(DIST);
    writeFileSync(path.join(DIST, "cv.html"), cvHtml, "utf8");
  }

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
    `Built crowded living-painting site into ${DIST} (index.html=${Buffer.byteLength(indexHtml)}B, css=${Buffer.byteLength(css)}B, csp=${prepaintHash})`,
  );
}

await run();
