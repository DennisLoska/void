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
import { CollageData } from "../data/collage.data";
import { CuriositiesData } from "../data/curiosities.data";
import { LadderData } from "../data/ladder.data";
import { ProfileData } from "../data/profile.data";
import { WhispersData } from "../data/whispers.data";
import { WorldsData } from "../data/worlds.data";
import { Seo } from "../src/domain/Seo";

const ROOT = path.resolve(import.meta.dirname, "..");
const DIST = path.resolve(process.env.LOSKA_OUT || path.join(ROOT, "dist"));
const ORIGIN = SiteConfig.normalizeOrigin(process.env.SITE_CANONICAL_URL);

const STYLE_ORDER = ["tokens.css", "base.css", "editorial.css", "motion.css"] as const;

const PREPAINT_SCRIPT =
  '(function(){try{var s=JSON.parse(localStorage.getItem("loska.state.v1")||"{}");var d=document.documentElement.dataset;if(s.theme==="parchment"||s.theme==="night")d.theme=s.theme;if(s.lens==="dreamcore"||s.lens==="chiaroscuro")d.lens=s.lens}catch(e){}})();';

function sha256CspHash(source: string): string {
  const digest = createHash("sha256").update(source, "utf8").digest("base64");
  return `sha256-${digest}`;
}

function minifyCss(raw: string): string {
  return transformSync(raw, { loader: "css", minify: true }).code.trim();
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

function renderPlate(
  name: string,
  w: number,
  h: number,
  cls: string,
  style = "",
  eager = false,
): string {
  const loadAttrs = eager
    ? 'decoding="async"'
    : 'loading="lazy" fetchpriority="low" decoding="async"';
  const styleAttr = style ? ` style="${style}"` : "";
  return `<picture class="art-cutout ${cls}"${styleAttr} aria-hidden="true">
    <source srcset="/paintings/${name}.avif" type="image/avif">
    <img src="/paintings/${name}.webp" alt="" width="${w}" height="${h}" ${loadAttrs}>
  </picture>`;
}

function renderSticker(
  file: string,
  w: number,
  h: number,
  cls: string,
  style = "",
): string {
  const styleAttr = style ? ` style="${style}"` : "";
  return `<img class="sticker-raw ${cls}"${styleAttr} src="/stickers/${file}" alt="" width="${w}" height="${h}" loading="lazy" fetchpriority="low" decoding="async" aria-hidden="true">`;
}

function renderTalisman(id: string, cls = "charm-float", style = ""): string {
  const item = WhispersData.findById(id);
  if (!item) return "";
  const styleAttr = style ? ` style="${style}"` : "";
  return `<button type="button" class="talisman-btn ${cls}"${styleAttr} data-whisper-id="${item.id}" aria-expanded="false" aria-controls="whisper-drawer" aria-label="${Seo.escapeHtml(item.label)}">
    <img src="${item.sticker}" alt="" width="56" height="56" loading="lazy" fetchpriority="low" decoding="async">
    <span class="talisman-note">${Seo.escapeHtml(item.caption)}</span>
  </button>`;
}

function renderCutoutLetters(word: string, cls = ""): string {
  const tints = ["#f8b4ec", "#ffe094", "#8ef7ff", "#79ff4a", "#ffffff", "#ffb4d6"] as const;
  const tilts = ["-7deg", "5deg", "-4deg", "8deg", "-6deg", "4deg"] as const;
  return `<span class="cutout-letters ${cls}">${word
    .split("")
    .map((ch, idx) =>
      ch === " "
        ? '<span class="cutout-gap">&nbsp;</span>'
        : `<span class="cutout-ch" style="--ch-tint:${tints[idx % tints.length]};--tilt:${tilts[idx % tilts.length]}">${Seo.escapeHtml(ch)}</span>`,
    )
    .join("")}</span>`;
}

function renderCornerStamps(isSubpage: boolean): string {
  return `<header class="ink-corners">
    <a class="corner-stamp corner-stamp--left" href="${isSubpage ? "/" : "#shore"}" aria-label="Dennis Loska - Return to the shore">
      <img class="brand-mark" src="/icon-64.png" alt="" width="24" height="24" fetchpriority="low" decoding="async">
      <span class="stamp-time"><span data-hud-clock>22:22</span><span class="cursor-blink" aria-hidden="true">_</span></span>
      <span class="stamp-loc">berlin</span>
    </a>
    <div class="corner-stamp corner-stamp--right">
      <button type="button" class="ink-toggle" data-action="toggle-theme" aria-pressed="false" aria-label="Switch to parchment theme">
        <span class="theme-icon" data-svg-icon="true" aria-hidden="true"><svg class="icon-moon" width="13" height="13" viewBox="0 0 16 16"><path d="M11.8 10.6A5.6 5.6 0 0 1 5.4 4.2a5.7 5.7 0 0 1 .4-2.1A6.2 6.2 0 1 0 13.9 10.2a5.7 5.7 0 0 1-2.1.4z" fill="currentColor"/></svg><svg class="icon-sun" width="13" height="13" viewBox="0 0 16 16"><circle cx="8" cy="8" r="3.4" fill="currentColor"/><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><line x1="8" y1="1.2" x2="8" y2="3"/><line x1="8" y1="13" x2="8" y2="14.8"/><line x1="1.2" y1="8" x2="3" y2="8"/><line x1="13" y1="8" x2="14.8" y2="8"/><line x1="3.2" y1="3.2" x2="4.5" y2="4.5"/><line x1="11.5" y1="11.5" x2="12.8" y2="12.8"/><line x1="12.8" y1="3.2" x2="11.5" y2="4.5"/><line x1="4.5" y1="11.5" x2="3.2" y2="12.8"/></g></svg></span>
        <span class="theme-label">Night</span>
      </button>
      <button type="button" class="ink-toggle ink-toggle--rabbit" data-action="toggle-lens" aria-pressed="false" aria-label="Toggle dreamcore lens">(\\_/)</button>
    </div>
  </header>`;
}

function renderFooter(isSubpage: boolean): string {
  return `<footer class="ink-colophon">
    <p class="colophon-whisper">${Seo.escapeHtml(ProfileData.COLOPHON.note)}</p>
    <div class="colophon-links">
      <a href="/privacy">privacy</a>
      <a href="${isSubpage ? "/" : "#shore"}">${isSubpage ? "return to painting" : "back to shore"}</a>
      <span aria-hidden="true">(\\_/) (o.o) &middot; hjkl</span>
    </div>
  </footer>`;
}

function renderWhisperDrawer(): string {
  return `<aside id="whisper-drawer" class="whisper-drawer" data-whisper-drawer data-open="false" aria-hidden="true" inert aria-live="polite" aria-label="Painting whisper note">
    <img class="whisper-drawer-icon" data-whisper-icon src="/stickers/starry-bunny.svg" alt="" width="44" height="44" loading="lazy" fetchpriority="low" decoding="async">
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
    ? `<link rel="preload" href="/paintings/portal-monolith.avif" as="image" type="image/avif" media="(min-width: 641px)">
    <link rel="preload" href="/paintings/pixel-eye-portal.avif" as="image" type="image/avif" media="(min-width: 641px)">`
    : "";

  const margins = options.includeCanvasChrome
    ? `<aside class="dimension-ruler" aria-hidden="true">
      <span>12 D</span><span>11 D</span><span>10 D</span><span>09 D</span><span>08 D</span><span>07 D</span>
      <span class="dimension-spine">void &middot; vision</span>
    </aside>
    <aside class="elevation-rail" aria-hidden="true">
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
    <meta name="theme-color" content="#0c0e24">
    <link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
    <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
    <link rel="manifest" href="/site.webmanifest">
    <link rel="preload" href="/fonts/gaegu-normal-latin.woff2" as="font" type="font/woff2" crossorigin fetchpriority="high">
    <link rel="preload" href="/fonts/cormorant-garamond-normal-latin.woff2" as="font" type="font/woff2" crossorigin media="(min-width: 641px)">
    <link rel="preload" href="/fonts/silkscreen-normal-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="/fonts/space-mono-normal-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="/fonts/cormorant-garamond-italic-latin.woff2" as="font" type="font/woff2" crossorigin media="(min-width: 960px)">
    ${heroPreloads}
    ${headTags}
    <style>${options.css}</style>
    <script>${PREPAINT_SCRIPT}</script>
    <script type="module" src="${options.entryScript}" fetchpriority="low"></script>
  </head>
  <body>
    <a class="skip-link" href="#main-content">Skip to painting</a>
    <div class="stage-backdrop" aria-hidden="true"></div>
    <div id="loska-stage" class="stage-host" aria-hidden="true"></div>
    ${renderCornerStamps(Boolean(options.isSubpage))}
    ${margins}
    <main id="main-content">${compactHtmlMarkup(options.body)}</main>
    ${renderFooter(Boolean(options.isSubpage))}
    ${options.includeCanvasChrome ? renderWhisperDrawer() : ""}
  </body>
</html>
`;
}

function renderIndexBody(): string {
  const book = (id: string): string =>
    Seo.escapeHtml(CollageData.BOOK_VEILS.find((b) => b.id === id)?.text ?? "");

  // Scattered curiosity clippings (ZERO rectangular grid cards!)
  const filterButtons = CuriositiesData.CATEGORIES.map(
    (cat, idx) =>
      `<button type="button" class="ink-filter" data-filter="${cat.id}" aria-pressed="${idx === 0 ? "true" : "false"}">${Seo.escapeHtml(cat.label.toLowerCase())}</button>`,
  ).join("");

  const curiosityTilts = ["-3.4deg", "2.1deg", "-1.8deg", "3.2deg", "-2.6deg", "1.7deg"] as const;
  const curiosityClippings = CuriositiesData.ITEMS.map(
    (item, idx) => `<article class="pocket-clipping pocket-clipping--${idx % 3}" style="--tilt:${curiosityTilts[idx % curiosityTilts.length]}" data-curiosity-category="${item.category}">
      <span class="clipping-tag">${Seo.escapeHtml(item.tag)}</span>
      <h3 class="clipping-title">${Seo.escapeHtml(item.title)}</h3>
      <p class="clipping-note">${Seo.escapeHtml(item.note)}</p>
    </article>`,
  ).join("");

  // Four living vision streams (ZERO tarot card boxes!)
  const visionPlates = [
    { plate: "angelcore-seraph", w: 520, h: 371, numeral: "I", glyph: "simplicity", tilt: "-2.2deg" },
    { plate: "golden-harp", w: 338, h: 440, numeral: "VIII", glyph: "grace & razor", tilt: "2.4deg" },
    { plate: "lit-match", w: 355, h: 420, numeral: "XIV", glyph: "light in dark", tilt: "-1.9deg" },
    { plate: "white-whale", w: 540, h: 386, numeral: "IV", glyph: "sovereign rest", tilt: "1.8deg" },
  ] as const;

  const ethosStreams = ProfileData.PILLARS.map((pillar, idx) => {
    const v = visionPlates[idx] ?? visionPlates[0];
    return `<article class="vision-cluster vision-cluster--${idx}" style="--tilt:${v.tilt}">
      ${renderPlate(v.plate, v.w, v.h, "cutout-feathered cutout-vision")}
      <div class="vision-ink">
        <span class="vision-numeral">${v.numeral} &middot; ${v.glyph}</span>
        <h3>${Seo.escapeHtml(pillar.title)}</h3>
        <p class="vision-motto">${Seo.escapeHtml(pillar.motto)}</p>
        <p class="vision-body">${Seo.escapeHtml(pillar.body)}</p>
      </div>
    </article>`;
  }).join("");

  // Organic winding vertical Lothendil spine (Great Fish -03 -> Narrow Gate 00 -> Jacob's Ladder +03 -> Tree of Life +06)
  // Ordered bottom-to-top visually via CSS flex-direction: column-reverse so +06 Sabbath Summit sits at the crown!
  const rungOffsets = ["-26%", "18%", "-14%", "4%", "24%", "-22%", "14%", "-18%", "20%", "0%"] as const;
  const ladderNodes = LadderData.TILES.map((tile, idx) => {
    const isInitial = tile.index === LadderData.INITIAL_TILE_INDEX;
    const ariaLabel = Seo.escapeHtml(`${tile.code} ${tile.title}`);
    return `<button type="button" class="spine-rung spine-rung--${tile.kind}${isInitial ? " is-active" : ""}" style="--rung-shift:${rungOffsets[idx] ?? "0%"}" data-ladder-tile="${tile.index}" aria-label="${ariaLabel}"${isInitial ? ' aria-current="step"' : ""}>
      <span class="rung-dot" aria-hidden="true"></span>
      <span class="rung-code">${Seo.escapeHtml(tile.code)} </span>
      <span class="rung-name">${Seo.escapeHtml(tile.title.toLowerCase())}</span>
      <span class="rung-pilgrim" aria-hidden="true">(\\_/)</span>
    </button>`;
  }).join("");

  const initialTile = LadderData.TILES[LadderData.INITIAL_TILE_INDEX]!;

  // Scattered bare ink doorways over the crimson velvet curtain (ZERO world card boxes!)
  const worldStickers = [
    "narrow-gate.svg",
    "seraph-eye.svg",
    "cassette-charm.svg",
    "pixel-bike.svg",
  ] as const;
  const worldTilts = ["-2.4deg", "1.9deg", "-1.6deg", "2.6deg"] as const;
  const worldDoorways = WorldsData.DOORWAYS.map((world, idx) => {
    const sticker = worldStickers[idx] ?? "starry-bunny.svg";
    const link =
      world.href && world.linkLabel
        ? `<a class="doorway-href" href="${Seo.escapeHtml(world.href)}" target="_blank" rel="noopener noreferrer">${Seo.escapeHtml(world.linkLabel.toLowerCase())} -&gt;</a>`
        : "";
    return `<li class="ink-doorway ink-doorway--${idx}" style="--tilt:${worldTilts[idx % worldTilts.length]}">
      <div class="doorway-meta">
        <span class="doorway-idx">/ p*rtal ${Seo.escapeHtml(world.index)}</span>
        <img class="charm-stepped" src="/stickers/${sticker}" alt="" width="34" height="34" loading="lazy" fetchpriority="low" decoding="async">
      </div>
      <h3>${Seo.escapeHtml(world.name)}</h3>
      <span class="doorway-tag">${Seo.escapeHtml(world.domain)}</span>
      <p>${Seo.escapeHtml(world.summary)}</p>
      ${link}
    </li>`;
  }).join("");

  const socialLinks = ProfileData.SOCIALS.map((social) => {
    const ext = social.external ? ' target="_blank" rel="noopener noreferrer"' : "";
    const ariaLabel = Seo.escapeHtml(`${social.label}: ${social.handle}`);
    return `<li><a class="bare-portal-link" href="${Seo.escapeHtml(social.href)}" aria-label="${ariaLabel}"${ext}><span>${Seo.escapeHtml(social.label.toLowerCase())} </span><em>${Seo.escapeHtml(social.handle)}</em></a></li>`;
  }).join("");

  return `<!-- CHAMBER I: THE CONSCIOUS THRESHOLD (Zero hero headline, pure crowded living mixed-media painting) -->
  <section id="shore" class="dream-chamber chamber-threshold">
    <picture class="chamber-bg chamber-bg--lcp breath-plate" aria-hidden="true">
      <source srcset="/paintings/portal-monolith-mobile.avif" type="image/avif" media="(max-width: 640px)">
      <source srcset="/paintings/portal-monolith.avif" type="image/avif">
      <source srcset="/paintings/portal-monolith-mobile.webp" type="image/webp" media="(max-width: 640px)">
      <img data-breath-plate="0" src="/paintings/portal-monolith.webp" alt="" width="1024" height="640" decoding="async">
    </picture>

    <!-- Upside-down top edge handwriting (468023267 / witch_in_heaven grammar) -->
    <p class="edge-upside" aria-hidden="true">i do not want a sterile webpage &middot; i wanna live inside truth &middot; offline is the new peace &middot; wach bleiben im freien Fall &middot; be here now</p>

    <!-- Translucent double-exposed antique book columns melting into sky & water -->
    <p class="book-curtain book-curtain--nw" aria-hidden="true">${book("karamazov-stars")} ${book("carroll-mist")}</p>
    <p class="book-curtain book-curtain--ne" aria-hidden="true">${book("eckhart-eye")} ${book("st-john-night")}</p>

    <!-- Gritty mixed-media dither, halftone pixel eye, neon ghost bunny & tangled web colliding directly over water -->
    ${renderPlate("pixel-eye-portal", 540, 450, "cutout-screen cutout-eye-top charm-pulse")}
    ${renderPlate("dither-acid-cloud", 520, 433, "cutout-dither cutout-acid-nw")}
    ${renderPlate("neon-ghost-bunny", 323, 420, "cutout-screen cutout-ghost-ne charm-float")}
    ${renderPlate("starry-bunny-halo", 460, 460, "cutout-feathered cutout-bunny-sw")}
    ${renderPlate("cobalt-bear-clouds", 460, 460, "cutout-feathered cutout-bear-se")}
    ${renderPlate("pixel-butterfly-spiral", 480, 400, "cutout-screen cutout-butterflies-mid")}

    <!-- Dense overlapping doodles, pixel vines, gummy bears, cabochon heart & spiral marks -->
    ${renderSticker("doodle-web.svg", 220, 186, "st-web-nw")}
    ${renderSticker("pixel-vine.svg", 56, 150, "st-vine-left")}
    ${renderSticker("doodle-bunny-sketch.svg", 92, 114, "st-sketch-bunny-l")}
    ${renderSticker("doodle-stars-swarm.svg", 150, 116, "st-stars-top")}
    ${renderSticker("gummy-bear-mint.svg", 64, 78, "st-gummy-1", "--tilt:-14deg")}
    ${renderSticker("gummy-bear-pink.svg", 58, 71, "st-gummy-2", "--tilt:16deg")}
    ${renderSticker("black-heart-cabochon.svg", 66, 62, "st-cabochon-1")}
    ${renderSticker("doodle-phone.svg", 50, 58, "st-phone-r", "--tilt:11deg")}
    ${renderSticker("sound-ring.svg", 148, 148, "st-ring-c spiral-orbit")}
    ${renderSticker("pixel-star.svg", 72, 34, "st-star-tr")}
    ${renderSticker("crossed-ink-scribble.svg", 156, 62, "st-scribble-red")}
    ${renderSticker("myko-mushroom.svg", 48, 52, "st-shroom-t1", "--tilt:-9deg")}
    ${renderSticker("pixel-cat.svg", 52, 42, "st-cat-t1", "--tilt:7deg")}
    ${renderSticker("pixel-strawberry.svg", 42, 42, "st-berry-t1", "--tilt:-12deg")}
    ${renderSticker("pixel-dove.svg", 54, 42, "st-dove-t1", "--tilt:5deg")}

    <!-- Giant vertical blurred manifesto words (exact 'the internet is dead' collage spine!) -->
    <p class="vertical-manifesto" aria-hidden="true">offline is peace // IRL is back</p>

    <!-- Scattered organic foreground voice + scattered sticker-letter H1 (ZERO hero block!) -->
    <div class="threshold-field">
      <div class="threshold-scrawl-cluster">
        <span class="crimson-scrawl" aria-hidden="true">void &middot; vision !!</span>
        <span class="micro-whisper micro-whisper--mono" aria-hidden="true">einfach nur echt, nicht glatt &middot; 22:22 &middot; <svg style="display:inline;vertical-align:-1px" width="11" height="10" viewBox="0 0 12 10"><path d="M6 9.5L1 4.8C0 3.6 0.2 1.6 1.8 1c1.3-0.5 2.7 0.2 4.2 1.8C7.5 1.2 8.9 0.5 10.2 1c1.6 0.6 1.8 2.6 0.8 3.8L6 9.5z" fill="#ff5799"/></svg> 444</span>
        <h1 class="cutout-signature" aria-label="Dennis Loska">
          ${renderCutoutLetters("DENNIS", "cutout-row-1")}<span class="cutout-word-space">&nbsp;</span>${renderCutoutLetters("LOSKA", "cutout-row-2")}
        </h1>
        <p class="woven-bio-whisper">
          software engineer in berlin &middot; building quiet local-first worlds, living cinema, and honest craft out of <del>bloated hype</del> simplicity &amp; wonder.
        </p>
        <p class="abc-stamp" aria-hidden="true">${Seo.escapeHtml(CollageData.ABC_MARGINALIA)}</p>
      </div>

      <nav class="woven-portals" aria-label="Canvas portals">
        <span class="portals-prefix">/ p*rtals</span>
        <a class="woven-link" href="#origins">01 rabbit hole</a>
        <a class="woven-link" href="#ethos">02 living visions</a>
        <a class="woven-link" href="#ascent">03 jacob's ladder</a>
        <a class="woven-link" href="#worlds">04 velvet curtain</a>
        <a class="woven-link" href="#contact">05 write me</a>
      </nav>

      <div class="threshold-orbit-group">
        <svg class="spiral-ring spiral-orbit" viewBox="0 0 180 180" aria-hidden="true">
          <defs>
            <path id="whisperOrbit" d="M 90, 90 m -66, 0 a 66,66 0 1,1 132,0 a 66,66 0 1,1 -132,0"/>
          </defs>
          <text><textPath href="#whisperOrbit">create more &middot; consume less &middot; offline is peace &middot;</textPath></text>
        </svg>

        <button type="button" class="ascii-sign-btn" data-action="follow-rabbit" aria-pressed="false">
          <span class="ascii-sign-box">+-----------------------+
| delete the feed &amp;     |
| go climb a mountain   |
+-----------------------+
  (\\_/) ||
  (o.o) ||</span>
          <span class="ascii-sign-hint" data-rabbit-text>${Seo.escapeHtml(ProfileData.HERO.rabbitHint)}</span>
        </button>

        <div class="talisman-swarm">
          ${renderTalisman("portal-bunny", "charm-float", "--tilt:-5deg")}
          ${renderTalisman("prism-truth", "charm-pulse", "--tilt:4deg")}
          ${renderTalisman("looking-glass", "charm-float", "--tilt:-3deg")}
          ${renderTalisman("constellation-hjkl", "charm-stepped", "--tilt:6deg")}
        </div>
      </div>
    </div>

    <div class="mirror-footer-whisper" aria-hidden="true">
      <span class="mirrored-line">the silence of earth melted into the stars</span>
      <span class="mirror-clock">21:12</span>
    </div>
  </section>

  <!-- CHAMBER II: ALCHEMISTIN TEXT WALL & CHAOTIC RABBIT-HOLE COLLAGE (Zero cards! Text & stickers interwoven directly!) -->
  <section id="origins" class="dream-chamber dream-chamber--deferred chamber-alchemistin">
    <picture class="chamber-bg breath-plate" aria-hidden="true">
      <source srcset="/paintings/cosmic-eye-mobile.avif" type="image/avif" media="(max-width: 640px)">
      <source srcset="/paintings/cosmic-eye.avif" type="image/avif">
      <img data-breath-plate="1" src="/paintings/cosmic-eye.webp" alt="" width="896" height="640" loading="lazy" fetchpriority="low" decoding="async">
    </picture>

    <!-- Scattered overlapping mini art prints cloud (exact idol.jpg / clown_show.jpg chaotic wall!) -->
    <div class="mini-print-cloud" aria-hidden="true">
      ${renderPlate("myko-mushroom", 440, 440, "mini-print mp-1")}
      ${renderPlate("clever-crow-cake", 460, 460, "mini-print mp-2")}
      ${renderPlate("lost-sheep", 440, 440, "mini-print mp-3")}
      ${renderPlate("hermit-crab", 460, 460, "mini-print mp-4")}
      ${renderPlate("fez-dragon", 440, 440, "mini-print mp-5")}
      ${renderPlate("alps-road-bike", 520, 371, "mini-print mp-6")}
      ${renderPlate("piano-rain-window", 520, 371, "mini-print mp-7")}
      ${renderPlate("underwater-library", 520, 371, "mini-print mp-8")}
      ${renderPlate("rainbow-prism-garden", 460, 460, "mini-print mp-9")}
      ${renderPlate("sleepy-sun-meadow", 520, 371, "mini-print mp-10")}
      ${renderPlate("weeping-sun", 440, 440, "mini-print mp-11")}
      ${renderPlate("wild-rose-thorns", 440, 432, "mini-print mp-12")}
    </div>

    <!-- Cute stickers piled RIGHT ON TOP of the text wall (exact alchemistin.jpg & 22.30.16 density!) -->
    ${renderSticker("pixel-strawberry.svg", 48, 48, "st-alc-1 charm-stepped", "--tilt:-8deg")}
    ${renderSticker("pixel-rainbow-cloud.svg", 64, 48, "st-alc-2 charm-float", "--tilt:6deg")}
    ${renderSticker("pixel-cat.svg", 56, 44, "st-alc-3 charm-stepped", "--tilt:-5deg")}
    ${renderSticker("pixel-dove.svg", 58, 44, "st-alc-4 charm-float", "--tilt:9deg")}
    ${renderSticker("pixel-candle.svg", 48, 56, "st-alc-5 charm-pulse")}
    ${renderSticker("pixel-notes.svg", 52, 42, "st-alc-6 charm-stepped", "--tilt:-12deg")}
    ${renderSticker("pixel-rose.svg", 52, 56, "st-alc-7 charm-float", "--tilt:7deg")}
    ${renderSticker("holo-train.svg", 118, 60, "st-alc-8 charm-float", "--tilt:-4deg")}
    ${renderSticker("botanical-press.svg", 66, 132, "st-alc-9", "--tilt:10deg")}
    ${renderSticker("doodle-puzzle.svg", 54, 54, "st-alc-10 charm-stepped", "--tilt:14deg")}
    ${renderSticker("cherub-sparkle.svg", 54, 38, "st-alc-11 charm-float", "--tilt:-9deg")}
    ${renderSticker("red-vortex.svg", 92, 92, "st-alc-12 spiral-orbit")}
    ${renderSticker("pixel-vine.svg", 52, 140, "st-vine-right")}

    <div class="alchemistin-canvas">
      <div class="alchemistin-head">
        <span class="crimson-scrawl" aria-hidden="true">01 // down the rabbit hole &middot; narrator, calm down.</span>
        <h2 class="woven-chamber-title">${Seo.escapeHtml(ProfileData.ORIGINS.heading)}</h2>
      </div>

      <!-- Full-width interwoven translucent diary stream (alchemistin.jpg full-width text curtain!) -->
      <div class="diary-curtain">
        <p class="diary-line diary-line--luminous">${Seo.escapeHtml(ProfileData.ORIGINS.paragraphs[0]!)}</p>
        <p class="diary-whisper-cut" aria-hidden="true">kill the car radio. sit with the rattle. // Fruechte, nicht Wuensche.</p>
        <p class="diary-line diary-line--bold">${Seo.escapeHtml(ProfileData.ORIGINS.paragraphs[1]!)}</p>
        <p class="diary-line diary-line--hand">${Seo.escapeHtml(ProfileData.ORIGINS.paragraphs[2]!)}</p>
        <p class="diary-line diary-line--serif">${Seo.escapeHtml(ProfileData.ORIGINS.paragraphs[3]!)}</p>
        <p class="book-curtain book-curtain--inline" aria-hidden="true">${book("macdonald-wall")} ${book("chesterton-daisy")}</p>
      </div>

      <div class="alchemistin-aside-cluster">
        <!-- Frosted pastel /afk chat bubble tucked asymmetrically in the collage -->
        <aside class="afk-bubble" aria-label="Automated away note">
          <div class="afk-bar">
            <span class="afk-dot afk-dot--pink"></span>
            <span class="afk-dot afk-dot--gold"></span>
            <span class="afk-dot afk-dot--cyan"></span>
            <span>automated /afk // 03:22</span>
          </div>
          <p class="afk-lead">probably riding south toward the alps or tending local-first tools on linux. leave a light on.</p>
          <p class="afk-micro">berlin &middot; typescript / rust / webgl2 &middot; dennisloska.com &amp; loska.dev</p>
        </aside>

        <div class="talisman-swarm talisman-swarm--dense">
          ${renderTalisman("myko-mushroom", "charm-float", "--tilt:-6deg")}
          ${renderTalisman("clever-crow", "charm-pulse", "--tilt:5deg")}
          ${renderTalisman("paint-lamb", "charm-float", "--tilt:-4deg")}
          ${renderTalisman("crying-sun", "charm-pulse", "--tilt:3deg")}
          ${renderTalisman("alps-bike", "charm-stepped", "--tilt:-5deg")}
          ${renderTalisman("hermit-crab", "charm-float", "--tilt:6deg")}
        </div>
      </div>

      <!-- Pocket curiosities woven as loose overlapping diary clippings (ZERO card grid!) -->
      <div class="pocket-scatter">
        <div class="pocket-header">
          <span class="crimson-scrawl" aria-hidden="true">things tucked in my coat pockets</span>
          <span class="curiosity-count" data-curiosity-count>${CuriositiesData.ITEMS.length} notes</span>
        </div>
        <div class="ink-filter-bar" role="group" aria-label="Filter pocket notes" data-curiosity-filters>${filterButtons}</div>
        <div class="pocket-cloud" data-curiosity-grid>${curiosityClippings}</div>
      </div>
    </div>
  </section>

  <!-- CHAMBER III: WITCH IN HEAVEN / FOUR LIVING VISIONS (Zero tarot cards! Feathered paintings + xerox pilgrim + book walls!) -->
  <section id="ethos" class="dream-chamber dream-chamber--deferred chamber-visions">
    <picture class="chamber-bg breath-plate" aria-hidden="true">
      <source srcset="/paintings/heidelberg-mist.avif" type="image/avif">
      <img data-breath-plate="2" src="/paintings/heidelberg-mist.webp" alt="" width="960" height="600" loading="lazy" fetchpriority="low" decoding="async">
    </picture>

    ${renderPlate("xerox-pilgrim", 298, 440, "cutout-xerox cutout-pilgrim-l")}
    ${renderPlate("dither-acid-cloud", 520, 433, "cutout-dither cutout-acid-se")}
    ${renderPlate("neon-ghost-bunny", 323, 420, "cutout-screen cutout-ghost-sw")}
    ${renderPlate("wild-rose-thorns", 440, 432, "cutout-feathered cutout-vis-rose")}
    ${renderPlate("rainbow-prism-garden", 460, 460, "cutout-feathered cutout-vis-prism")}
    ${renderSticker("ink-hands.svg", 210, 105, "st-hands-mid")}
    ${renderSticker("doodle-crown-scribble.svg", 92, 62, "st-crown-mid charm-stepped", "--tilt:-12deg")}
    ${renderSticker("doodle-puzzle.svg", 48, 48, "st-puz-1", "--tilt:-18deg")}
    ${renderSticker("doodle-puzzle.svg", 42, 42, "st-puz-2", "--tilt:22deg")}
    ${renderSticker("silver-spiral.svg", 104, 104, "st-spiral-mid spiral-orbit")}
    ${renderSticker("paint-lamb.svg", 56, 47, "st-vis-1 charm-float", "--tilt:8deg")}
    ${renderSticker("pixel-rose.svg", 52, 56, "st-vis-2 charm-stepped", "--tilt:-6deg")}
    ${renderSticker("gummy-bear-pink.svg", 48, 59, "st-vis-3 charm-float", "--tilt:14deg")}
    ${renderSticker("holo-train.svg", 108, 54, "st-vis-4 charm-float", "--tilt:-4deg")}

    <p class="book-curtain book-curtain--nw" aria-hidden="true">${book("jung-german-tree")} ${book("boehme-silence")}</p>
    <p class="book-curtain book-curtain--ne" aria-hidden="true">${book("enoch-water")}</p>

    <div class="visions-field">
      <div class="visions-head">
        <span class="mirrored-line" aria-hidden="true">ordo ab chao // lux in tenebris</span>
        <h2 class="woven-chamber-title">What I stand for.</h2>
        <p class="diary-whisper-cut" aria-hidden="true">das Kind malt neben dem Schatten &middot; perhaps the fire burns in another color</p>
      </div>

      <div class="visions-constellation">${ethosStreams}</div>

      <div class="talisman-swarm">
        ${renderTalisman("fez-dragon", "charm-float", "--tilt:-4deg")}
        ${renderTalisman("golden-harp", "charm-pulse", "--tilt:4deg")}
      </div>
    </div>

    <p class="edge-upside edge-upside--bottom" aria-hidden="true">practice patience and diligence &middot; everything always changes &middot; where you tend a rose, a thistle cannot grow</p>
  </section>

  <!-- CHAMBER IV: THE ORGANIC LOTHENDIL SPINE (Great Fish -03 -> Narrow Gate 00 -> Jacob's Ladder +03 -> Tree of Life +06; ZERO 5x2 grid!) -->
  <section id="ascent" class="dream-chamber dream-chamber--deferred chamber-spine">
    <picture class="chamber-bg breath-plate" aria-hidden="true">
      <source srcset="/paintings/alpine-lake.avif" type="image/avif">
      <img data-breath-plate="3" src="/paintings/alpine-lake.webp" alt="" width="960" height="600" loading="lazy" fetchpriority="low" decoding="async">
    </picture>

    ${renderPlate("tree-of-life", 406, 480, "cutout-feathered cutout-summit-tree")}
    ${renderPlate("jacobs-ladder", 371, 520, "cutout-screen cutout-mid-ladder charm-pulse")}
    ${renderPlate("narrow-gate", 520, 371, "cutout-feathered cutout-shore-gate")}
    ${renderPlate("great-fish", 540, 338, "cutout-feathered cutout-deep-fish")}
    ${renderPlate("pixel-train", 520, 360, "cutout-screen cutout-cloud-train")}

    ${renderSticker("ouroboros-coil.svg", 124, 124, "st-ouroboros spiral-orbit")}
    ${renderSticker("pixel-sword.svg", 56, 60, "st-sword-asc charm-stepped", "--tilt:-16deg")}
    ${renderSticker("pixel-butterfly.svg", 64, 38, "st-bfly-asc charm-float", "--tilt:14deg")}
    ${renderSticker("seraph-eye.svg", 160, 106, "st-seraph-asc charm-pulse")}
    ${renderSticker("ink-scribble.svg", 130, 130, "st-ink-asc")}

    <div class="spine-field">
      <div class="spine-head">
        <span class="crimson-scrawl" aria-hidden="true">03 // lothendil &middot; grace &amp; the razor</span>
        <h2 class="woven-chamber-title">Climbing Jacob's ladder.</h2>
        <p class="woven-sub">touch any glowing rung along the painted spine, from the Great Fish (-03) through the Narrow Gate (00) up to the 7-fruit Tree of Life (+06).</p>
      </div>

      <div class="spine-stage">
        <div class="spine-river" aria-label="Organic Snakes and Ladders pilgrimage spine">
          <svg class="spine-svg-thread" viewBox="0 0 260 640" preserveAspectRatio="none" aria-hidden="true">
            <path d="M130 24 C178 96 76 168 148 240 C208 300 72 372 138 450 C190 512 88 576 130 624" fill="none" stroke="rgba(237,194,127,0.52)" stroke-width="2.4" stroke-dasharray="6 7"/>
            <path d="M114 390 C42 436 212 496 106 588" fill="none" stroke="rgba(132,196,219,0.58)" stroke-width="2" stroke-dasharray="3 5"/>
          </svg>
          <div class="spine-rungs">${ladderNodes}</div>
        </div>

        <div class="spine-whisper-panel">
          <div class="spine-readout" aria-live="polite">
            <div class="ladder-status-line" data-ladder-status>${Seo.escapeHtml(initialTile.code)} &middot; ${Seo.escapeHtml(initialTile.title.toUpperCase())}</div>
            <p class="ladder-message" data-ladder-message>${Seo.escapeHtml(initialTile.message)}</p>
            <div class="ladder-stats">
              <span>turns <strong data-ladder-turns>0</strong></span>
              <span>snakes <strong data-ladder-snakes>0</strong></span>
              <span>ladders <strong data-ladder-ladders>0</strong></span>
            </div>
          </div>

          <div class="spine-actions">
            <button type="button" class="ink-action ink-action--gold" data-action="ladder-step">take a step -&gt;</button>
            <button type="button" class="ink-action" data-action="ladder-deep">call from the deep</button>
            <button type="button" class="ink-action" data-action="ladder-reset">return to shore</button>
          </div>

          <div class="talisman-swarm">
            ${renderTalisman("great-fish", "charm-float", "--tilt:-4deg")}
            ${renderTalisman("narrow-gate", "charm-pulse", "--tilt:3deg")}
            ${renderTalisman("tree-of-life", "charm-float", "--tilt:-3deg")}
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- CHAMBER V: BEHIND THE VELVET CURTAIN (Doorways & quiet farewell 'y e s .' - ZERO world boxes!) -->
  <section id="worlds" class="dream-chamber dream-chamber--deferred chamber-curtain">
    <picture class="chamber-bg breath-plate" aria-hidden="true">
      <source srcset="/paintings/velvet-curtain.avif" type="image/avif">
      <img data-breath-plate="4" src="/paintings/velvet-curtain.webp" alt="" width="960" height="600" loading="lazy" fetchpriority="low" decoding="async">
    </picture>

    ${renderPlate("pixel-butterfly-spiral", 480, 400, "cutout-screen cutout-curtain-bfly")}
    ${renderPlate("sleepy-sun-meadow", 520, 371, "cutout-feathered cutout-curtain-meadow")}
    ${renderPlate("weeping-sun", 440, 440, "cutout-feathered cutout-curtain-sun")}
    ${renderSticker("neon-ribbon.svg", 260, 146, "st-curtain-ribbon charm-float")}
    ${renderSticker("pixel-vine.svg", 56, 150, "st-vine-left")}
    ${renderSticker("doodle-bunny-sketch.svg", 88, 108, "st-curtain-bunny charm-float")}
    ${renderSticker("sound-ring.svg", 136, 136, "st-curtain-ring spiral-orbit")}
    ${renderSticker("black-heart-cabochon.svg", 54, 51, "st-curtain-heart charm-pulse")}
    ${renderSticker("clever-crow.svg", 58, 48, "st-curt-1 charm-float", "--tilt:-8deg")}
    ${renderSticker("pixel-rainbow-cloud.svg", 64, 48, "st-curt-2 charm-float", "--tilt:6deg")}
    ${renderSticker("crying-sun.svg", 52, 52, "st-curt-3 charm-pulse", "--tilt:-5deg")}

    <p class="book-curtain book-curtain--nw" aria-hidden="true">${book("dante-stars")}</p>

    <div class="curtain-field">
      <div class="curtain-head">
        <span class="crimson-scrawl" aria-hidden="true">04 // behind the velvet curtain &middot; own nothing. build like it matters anyway.</span>
        <h2 class="woven-chamber-title">Doorways worth opening.</h2>
      </div>

      <ol class="doorways-constellation">${worldDoorways}</ol>

      <div id="contact" class="farewell-altar">
        <div class="talisman-swarm talisman-swarm--finale">
          ${renderTalisman("pixel-snail", "charm-stepped", "--tilt:-5deg")}
          ${renderTalisman("cobalt-bear", "charm-float", "--tilt:0deg")}
          ${renderTalisman("cassette-picardy", "charm-pulse", "--tilt:5deg")}
        </div>
        <p class="farewell-yes">y e s .</p>
        <p class="farewell-picardy" aria-hidden="true">E minor -&gt; E major &middot; 04:44 &middot; offline is peace</p>
        <h2 class="sr-only">${Seo.escapeHtml(ProfileData.CONTACT.heading)}</h2>
        <p class="farewell-lead">${Seo.escapeHtml(ProfileData.CONTACT.body)}</p>
        <ul class="bare-socials" aria-label="Contact and social portals">${socialLinks}</ul>
      </div>
    </div>
  </section>`;
}

function renderPrivacyBody(): string {
  return `<section class="canvas-frame subpage">
    <p class="crimson-scrawl">p r i v a c y &middot; z e r o &nbsp; t r a c k i n g</p>
    <h1>Privacy by absence.</h1>
    <p>This living painting is static by design: zero backend sessions, zero analytics beacons, zero third-party scripts, and zero cookies.</p>
    <div class="subpage-note">
      <h2>What stays on your machine</h2>
      <ul class="subpage-list">
        <li><strong>Local preferences only:</strong> Your chosen veil (Night or Parchment), dreamcore lens, and Jacob's Ladder rung live solely in <code>localStorage</code> under <code>loska.state.v1</code> and never leave your browser.</li>
        <li><strong>Self-hosted everything:</strong> All fonts, benchmark artworks, 50 stickers, stylesheets, and scripts are served directly from this origin.</li>
        <li><strong>Direct contact:</strong> If you email <a href="mailto:${Seo.escapeHtml(SiteConfig.AUTHOR.email)}">${Seo.escapeHtml(SiteConfig.AUTHOR.email)}</a>, your message is handled solely for direct correspondence.</li>
      </ul>
    </div>
    <nav class="subpage-actions" aria-label="Return navigation">
      <a class="ink-action ink-action--gold" href="/">return to the painting -&gt;</a>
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
      <a class="ink-action ink-action--gold" href="/">return to the painting -&gt;</a>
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
  mkdirSync(path.join(DIST, "icons"), { recursive: true });

  cpSync(path.join(ROOT, "assets", "fonts"), path.join(DIST, "fonts"), { recursive: true });
  cpSync(path.join(ROOT, "assets", "paintings"), path.join(DIST, "paintings"), { recursive: true });
  cpSync(path.join(ROOT, "assets", "stickers"), path.join(DIST, "stickers"), { recursive: true });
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
      description: "Page not found. Return to the living painting on dennisloska.com.",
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
    `Built crowded living-painting site into ${DIST} (index.html=${Buffer.byteLength(indexHtml)}B, css=${Buffer.byteLength(css)}B, csp=${prepaintHash})`,
  );
}

await run();
