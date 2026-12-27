import { beforeAll, describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { brotliCompressSync } from "node:zlib";
import { SiteConfig } from "../../config/site.config";

const ROOT = path.resolve(import.meta.dirname, "../..");
const DIST = path.join(ROOT, "dist");

function extractHeadings(html: string): number[] {
  const levels: number[] = [];
  const regex = /<h([1-6])\b/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    levels.push(Number.parseInt(match[1]!, 10));
  }
  return levels;
}

function extractInlineExecutableScripts(html: string): string[] {
  const scripts: string[] = [];
  const regex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const attrs = match[1] ?? "";
    const content = match[2] ?? "";
    if (/\bsrc\s*=/.test(attrs)) continue;
    if (/type\s*=\s*["']application\/ld\+json["']/i.test(attrs)) continue;
    scripts.push(content);
  }
  return scripts;
}

function extractJsonLd(html: string): Record<string, unknown> {
  const match = html.match(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i);
  if (!match?.[1]) {
    throw new Error("Missing JSON-LD script block");
  }
  return JSON.parse(match[1]) as Record<string, unknown>;
}

describe("Built static editorial site & SEO invariants", () => {
  beforeAll(() => {
    if (!existsSync(path.join(DIST, "index.html"))) {
      execFileSync("bun", ["scripts/build.ts"], { cwd: ROOT, stdio: "inherit" });
    }
  });

  test("emits all required static pages, assets, metadata files, and Cloudflare configs", () => {
    const required = [
      "index.html",
      "privacy.html",
      "404.html",
      "robots.txt",
      "sitemap.xml",
      "llms.txt",
      "site.webmanifest",
      "_headers",
      "_redirects",
      "og-card.png",
      "favicon.ico",
      "favicon-16x16.png",
      "favicon-32x32.png",
      "icon-64.png",
      "apple-touch-icon.png",
      "icon-192.png",
      "icon-512.png",
      "favicon.png",
      "icons/favicon.svg",
      "fonts/gaegu-normal-latin.woff2",
      "fonts/cormorant-garamond-normal-latin.woff2",
      "fonts/cormorant-garamond-italic-latin.woff2",
      "fonts/silkscreen-normal-latin.woff2",
      "fonts/space-mono-normal-latin.woff2",
      "paintings/portal-monolith.avif",
      "paintings/portal-monolith-mobile.avif",
      "paintings/cole-expulsion-eden.avif",
      "paintings/cole-expulsion-eden-mobile.avif",
      "paintings/bierstadt-paradise-mountain.avif",
      "paintings/dornenwald-briars-bg.avif",
      "paintings/violet-desert-dusk-bg.avif",
      "paintings/violet-tempest-ocean-bg.avif",
      "paintings/prophet-harp-void.avif",
      "paintings/hourglass-void-books.avif",
      "paintings/silicon-seed-void.avif",
      "paintings/darko-eye-void.avif",
      "paintings/serpent-wave-void.avif",
      "paintings/storm-light-sea-void.avif",
      "paintings/dornenwald-pilgrim-void.avif",
      "paintings/classic-merson-desert.avif",
      "paintings/classic-martin-creation.avif",
      "gifs/vortex-angemon.webp",
      "gifs/vortex-digivice.webp",
      "gifs/vortex-ocarina.webp",
      "gifs/vortex-navi.webp",
      "gifs/vortex-loewenzahn.webp",
      "gifs/vortex-purple-sword.webp",
      "gifs/vortex-dove-star.webp",
      "gifs/vortex-white-moon.webp",
      "paintings/flaming-sword-codex.avif",
      "paintings/radiant-cross-pixel.avif",
      "paintings/illuminated-scripture.avif",
      "paintings/narrator-butterflies.avif",
      "paintings/sky-whale-clouds.avif",
      "paintings/sky-whale-storm.avif",
      "paintings/twilight-stag-mist.avif",
      "paintings/cyber-singularity.avif",
      "paintings/bread-wine-twilight.avif",
      "paintings/ancient-oak-roots.avif",
      "paintings/dornenwald-purple.avif",
      "paintings/briar-rose-codex.avif",
      "paintings/solitary-candle-cliff.avif",
      "paintings/classic-martin-expulsion.avif",
      "paintings/classic-friedrich-moon.avif",
      "paintings/classic-durer-knight.avif",
      "paintings/classic-briar-rose.avif",
      "paintings/classic-dore-jacob.avif",
      "paintings/classic-delacroix-dante.avif",
      "paintings/classic-dore-paradise-descent.avif",
      "paintings/void-cosmic-prism.avif",
      "paintings/olive-dove-sanctuary.avif",
      "paintings/dither-acid-cloud.avif",
      "paintings/narrow-gate.avif",
      "paintings/clever-crow-cake.avif",
      "stickers/flaming-sword.svg",
      "stickers/open-codex.svg",
      "stickers/radiant-cross.svg",
      "stickers/ichthys-fish.svg",
      "stickers/pixel-rose.svg",
      "stickers/cobalt-bear.svg",
      "stickers/cassette-charm.svg",
      "stickers/olive-dove.svg",
      "stickers/ancient-tree.svg",
      "stickers/bread-and-wine.svg",
      "stickers/cyber-singularity.svg",
      "stickers/terminal-monolith.svg",
      "stickers/circuit-compass.svg",
      "stickers/hologram-prism.svg",
      "stickers/clever-crow.svg",
      "stickers/paint-lamb.svg",
      "stickers/great-fish.svg",
      "stickers/tree-of-life.svg",
    ];
    for (const rel of required) {
      expect(existsSync(path.join(DIST, rel))).toBe(true);
    }

    const assetFiles = readdirSync(path.join(DIST, "assets"));
    const mainFile = assetFiles.find((f) => /^main-[A-Za-z0-9_-]+\.js$/.test(f));
    expect(mainFile).toBeDefined();
    expect(assetFiles.some((f) => /^canvas-stage-[A-Za-z0-9_-]+\.js$/.test(f))).toBe(true);
    expect(assetFiles.some((f) => /^pixi-vendor-[A-Za-z0-9_-]+\.js$/.test(f))).toBe(true);

    // Entry bundle must never statically import lazy canvas or PixiJS chunks
    const mainSource = readFileSync(path.join(DIST, "assets", mainFile!), "utf8");
    expect(mainSource).not.toMatch(/import[^;]*from\s*["'][^"']*pixi-vendor/);
    expect(mainSource).not.toMatch(/import[^;]*from\s*["'][^"']*canvas-stage/);
  });

  test("enforces semantic HTML, single h1, sequential headings, and landmarks across all pages", () => {
    for (const page of ["index.html", "privacy.html", "404.html"]) {
      const html = readFileSync(path.join(DIST, page), "utf8");
      expect(html).toContain("<!DOCTYPE html>");
      expect(html).toContain('<html lang="en"');
      expect(html).toContain('href="#main-content"');
      expect(html).toContain("<header");
      expect(html).toContain("<nav");
      expect(html).toContain("<main");
      expect(html).toContain("<footer");
      expect(html).not.toContain('<link rel="stylesheet"');

      const headings = extractHeadings(html);
      const h1Count = headings.filter((h) => h === 1).length;
      expect(h1Count).toBe(1);
      expect(headings[0]).toBe(1);

      for (let i = 1; i < headings.length; i++) {
        const prev = headings[i - 1]!;
        const curr = headings[i]!;
        // Heading level may never jump downward by more than 1 (e.g. h1 -> h3 is forbidden)
        expect(curr - prev).toBeLessThanOrEqual(1);
      }
    }

    const indexHtml = readFileSync(path.join(DIST, "index.html"), "utf8");
    expect(indexHtml).toContain('content="index, follow');
    expect(indexHtml).toContain('href="/fonts/gaegu-normal-latin.woff2" as="font"');
    expect(indexHtml).toContain('href="/fonts/cormorant-garamond-normal-latin.woff2" as="font"');
    expect(indexHtml).toContain('/paintings/portal-monolith.avif?v=');
    expect(indexHtml).toContain('/paintings/narrator-butterflies.avif?v=');
    expect(indexHtml).toContain("user-select:none");
    expect(indexHtml).toContain('<h1 class="sr-only">Dennis Loska</h1>');
    expect(indexHtml).toContain('<p class="vertical-manifesto" aria-hidden="true">offline is the new peace</p>');
    expect(indexHtml).not.toContain("lux in tenebris // offline");
    expect(indexHtml).not.toContain("slow beats frantic");
    expect(indexHtml).toContain("steady miles");
    expect(indexHtml).not.toContain("data-ladder-turns");
    expect(indexHtml).not.toContain("data-curiosity-filters");
    expect(indexHtml).not.toContain("paradise-mountain-bg");
    expect(indexHtml).not.toContain("alpine-lake");
    expect(indexHtml).not.toContain("narrator-bearded");
    expect(indexHtml).not.toContain("elevation-rail");
    expect(indexHtml).not.toContain("dimension-ruler");
    expect(indexHtml).not.toContain("corner-stamp--left");
    expect(indexHtml).not.toContain("hermit-crab");
    expect(indexHtml).not.toContain("pixel-eye-portal");
    expect(indexHtml).not.toContain("myko-mushroom");
    expect(indexHtml).not.toContain("fez-dragon");
    expect(indexHtml).not.toContain("cosmic-eye");
    expect(indexHtml).not.toContain("afk-bubble");
    expect(indexHtml).not.toContain("chi-rho");
    expect(indexHtml).not.toContain("pine-pilgrim-woods");
    expect(indexHtml).not.toContain("crown-of-thorns");
    expect(indexHtml).not.toContain("Static by design");
    expect(indexHtml).not.toContain("return to painting");
    expect(indexHtml.toLowerCase()).not.toContain("lothendil");
    expect(indexHtml.toLowerCase()).not.toContain("grace and the razor");
    expect(indexHtml.toLowerCase()).not.toContain("grace &amp; razor");
    expect(indexHtml.toLowerCase()).not.toContain("beauty beside the abyss");
    expect(indexHtml.toLowerCase()).not.toContain("lore streams");
    expect(indexHtml).not.toContain("toggle-theme");
    expect(indexHtml).not.toContain("seraph-eye");
    expect(indexHtml).not.toContain("ccc-");
    expect(indexHtml).not.toContain("lot-clean-heart");
    expect(indexHtml).not.toContain("classic-alchemist-lab");
    expect(indexHtml).not.toContain("classic-cellarius-heavens");
    expect(indexHtml).not.toContain("classic-kramskoi-wilderness");
    expect(indexHtml).not.toContain("void-labyrinth");
    expect(indexHtml).not.toContain("dornenwald-knight");
    expect(indexHtml).not.toContain("narrator-sketch-stars");
    expect(indexHtml).not.toContain("TypeScript, Bun, Rust");
    expect(indexHtml).toContain("cole-expulsion-eden");
    expect(indexHtml).toContain("bierstadt-paradise-mountain");
    expect(indexHtml).toContain("dornenwald-briars-bg");
    expect(indexHtml).toContain("violet-desert-dusk-bg");
    expect(indexHtml).toContain("violet-tempest-ocean-bg");
    expect(indexHtml).not.toContain("sahara-starlight-bg");
    expect(indexHtml).not.toContain("leviathan-tempest-bg");
    expect(indexHtml).toContain("prophet-harp-void");
    expect(indexHtml).toContain("hourglass-void-books");
    expect(indexHtml).toContain("silicon-seed-void");
    expect(indexHtml).toContain("darko-eye-void");
    expect(indexHtml).not.toContain("labyrinth-sea-cliff");
    expect(indexHtml).toContain("serpent-wave-void");
    expect(indexHtml).toContain("storm-light-sea-void");
    expect(indexHtml).toContain("classic-merson-desert");
    expect(indexHtml).toContain("classic-martin-creation");
    expect(indexHtml).toContain("The future belongs to God, and it is only he who reveals it, under special circumstances.");
    expect(indexHtml).toContain("sow silicon seeds");
    expect(indexHtml).toContain("philosopher's stone");
    expect(indexHtml).toContain("Spirit of God");
    expect(indexHtml).not.toContain("Read slowly, close the screen, live it");
    expect(indexHtml).not.toContain("Stay awake inside the spiral");
    expect(indexHtml).toContain("data-typewriter=");
    expect(indexHtml).toContain("data-scroll-fx=");
    expect(indexHtml).not.toContain("farewell-yes");
    expect(indexHtml).not.toContain("leviathan sleeps beneath the tide");
    expect(indexHtml).not.toContain("snake of complexity");
    expect(indexHtml).not.toContain("snake of noise");
    expect(indexHtml).not.toContain('class="spine-rung"');
    expect(indexHtml).not.toContain("spine-code");
    expect(indexHtml).not.toContain("spine-dot");
    expect(indexHtml).toContain("path-station--white");
    expect(indexHtml).toContain("path-station--black");
    expect(indexHtml).not.toContain("mountain-ascent-ridge");
    expect(indexHtml).not.toContain("heidelberg-mist");
    expect(indexHtml).not.toContain("desert-wilderness-bg");
    expect(indexHtml).not.toContain("abyssal-ocean-bg");
    expect(indexHtml).not.toContain("classic-rembrandt-jacob");
    expect(indexHtml).not.toContain("astrolabe-ruins-mist");
    expect(indexHtml).not.toContain("sand-hourglass-void");
    expect(indexHtml).not.toContain("desert-pilgrim-dunes");
    expect(indexHtml).not.toContain("crumbling-wall-shore");
    expect(indexHtml).toContain("sky-whale-clouds");
    expect(indexHtml).toContain("dornenwald-purple");
    expect(indexHtml).toContain("bread-wine-twilight");
    expect(indexHtml).toContain("classic-martin-expulsion");
    expect(indexHtml).toContain("classic-friedrich-moon");
    expect(indexHtml).toContain("except in my artistic expressions");
    expect(indexHtml).toContain("read old books");
    expect(indexHtml).toContain("cobalt-bear");
    expect(indexHtml).toContain("cassette-sacrifice");
    expect(indexHtml).toContain("sacrifice is a contract");
    expect(indexHtml).toContain("in filth it will be found");
    expect(indexHtml.toLowerCase()).not.toContain("lilith");
    expect(indexHtml.toLowerCase()).not.toContain("orthodoxy");
    expect(indexHtml).toContain('aria-label="Email: d.loska@proton.me"');

    // Enforce strict zero-duplicate painting, zero-duplicate decorative sticker/GIF, zero-duplicate relic, and zero-duplicate book-curtain invariants!
    const mainMatch = indexHtml.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
    expect(mainMatch?.[1]).toBeDefined();
    const mainHtml = mainMatch![1]!;

    const paintingImgs = Array.from(
      mainHtml.matchAll(/<img\b[^>]*src="\/paintings\/([a-z0-9-]+)\.webp(?:\?v=[a-f0-9]+)?"/g),
      (m) => m[1]!,
    );
    expect(paintingImgs.length).toBeGreaterThanOrEqual(45);
    const seenPaintings = new Map<string, number>();
    for (const stem of paintingImgs) {
      seenPaintings.set(stem, (seenPaintings.get(stem) ?? 0) + 1);
    }
    expect(Array.from(seenPaintings.entries()).filter(([, c]) => c > 1)).toEqual([]);

    const decoSprites = Array.from(
      mainHtml.matchAll(/<img\b[^>]*class="sticker-raw[^"]*"[^>]*src="\/((?:stickers|gifs)\/[a-z0-9.-]+)(?:\?v=[a-f0-9]+)?"/g),
      (m) => m[1]!,
    );
    expect(decoSprites.length).toBeGreaterThanOrEqual(34);
    const seenSprites = new Map<string, number>();
    for (const rel of decoSprites) {
      seenSprites.set(rel, (seenSprites.get(rel) ?? 0) + 1);
    }
    expect(Array.from(seenSprites.entries()).filter(([, c]) => c > 1)).toEqual([]);

    const whisperIds = Array.from(
      mainHtml.matchAll(/data-whisper-id="([a-z0-9-]+)"/g),
      (m) => m[1]!,
    );
    expect(whisperIds.length).toBe(26);
    expect(new Set(whisperIds).size).toBe(whisperIds.length);

    const bookCurtains = Array.from(
      mainHtml.matchAll(/<p class="book-curtain[^"]*"[^>]*>([\s\S]*?)<\/p>/g),
      (m) => m[1]!.trim(),
    );
    expect(bookCurtains.length).toBeGreaterThanOrEqual(12);
    expect(new Set(bookCurtains).size).toBe(bookCurtains.length);

    const privacyHtml = readFileSync(path.join(DIST, "privacy.html"), "utf8");
    expect(privacyHtml).toContain("return to the path");
    expect(privacyHtml).not.toContain("return to painting");
    expect(privacyHtml).not.toContain("return to the painting");
    expect(privacyHtml).not.toContain("Static by design");
    expect(privacyHtml).not.toContain("Jacob's Ladder");

    const notFoundHtml = readFileSync(path.join(DIST, "404.html"), "utf8");
    expect(notFoundHtml).toContain('content="noindex, nofollow"');
    expect(notFoundHtml).toContain("return to the path");
    expect(notFoundHtml).not.toContain("Static by design");
  });

  test("has zero broken internal asset links across all rendered HTML pages", () => {
    for (const page of ["index.html", "privacy.html", "404.html"]) {
      const html = readFileSync(path.join(DIST, page), "utf8");
      const urlRegex = /(?:href|src)="(\/[^"#?]*)"/g;
      let match: RegExpExecArray | null;
      while ((match = urlRegex.exec(html)) !== null) {
        const route = match[1]!;
        if (route === "/") continue;
        if (route === "/privacy") {
          expect(existsSync(path.join(DIST, "privacy.html"))).toBe(true);
          continue;
        }
        const diskPath = path.join(DIST, route.slice(1));
        expect(existsSync(diskPath)).toBe(true);
      }
    }
  });

  test("embeds valid JSON-LD Person and WebSite graph referencing both dennisloska.com and loska.dev", () => {
    const indexHtml = readFileSync(path.join(DIST, "index.html"), "utf8");
    const jsonLd = extractJsonLd(indexHtml);
    expect(jsonLd["@context"]).toBe("https://schema.org");

    const graph = jsonLd["@graph"] as Array<Record<string, unknown>>;
    expect(Array.isArray(graph)).toBe(true);

    const person = graph.find((node) => node["@type"] === "Person");
    const website = graph.find((node) => node["@type"] === "WebSite");
    expect(person).toBeDefined();
    expect(website).toBeDefined();
    expect(person?.name).toBe("Dennis Loska");
    expect(String(person?.url)).toContain("dennisloska.com");
    expect(person?.sameAs as string[]).toContain("https://loska.dev/");
    expect(String(website?.url)).toContain("dennisloska.com");
  });

  test("strict CSP hash in _headers matches the exact inline pre-paint script with zero unsafe-eval", () => {
    const headers = readFileSync(path.join(DIST, "_headers"), "utf8");
    expect(headers).not.toContain("unsafe-eval");
    const cspMatch = headers.match(/script-src\s+'self'\s+'(sha256-[A-Za-z0-9+/=]+)'/);
    expect(cspMatch?.[1]).toBeDefined();
    const expectedHash = cspMatch![1]!;

    for (const page of ["index.html", "privacy.html", "404.html"]) {
      const html = readFileSync(path.join(DIST, page), "utf8");
      const inlineScripts = extractInlineExecutableScripts(html);
      expect(inlineScripts).toHaveLength(1);
      const snippet = inlineScripts[0]!;
      expect(Buffer.byteLength(snippet, "utf8")).toBeLessThan(500);

      const computedHash = `sha256-${createHash("sha256").update(snippet, "utf8").digest("base64")}`;
      expect(computedHash).toBe(expectedHash);
    }
  });

  test("generates a valid 1200x630 PNG og-card and compact < 2KB favicon SVG", () => {
    const png = readFileSync(path.join(DIST, "og-card.png"));
    expect(png.length).toBeGreaterThan(1000);
    // PNG magic signature
    expect(Array.from(png.subarray(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
    expect(view.getUint32(16, false)).toBe(1200);
    expect(view.getUint32(20, false)).toBe(630);

    const faviconStat = statSync(path.join(DIST, "icons/favicon.svg"));
    expect(faviconStat.size).toBeLessThan(2048);
  });

  test("respects performance budgets and zero em-dash invariant across dist/", () => {
    const indexBytes = readFileSync(path.join(DIST, "index.html"));
    expect(indexBytes.length).toBeLessThanOrEqual(SiteConfig.BUDGETS.maxHtmlBytes);

    const assetsDir = path.join(DIST, "assets");
    const mainFile = readdirSync(assetsDir).find((f) => /^main-[A-Za-z0-9_-]+\.js$/.test(f))!;
    const mainJs = readFileSync(path.join(assetsDir, mainFile));
    const mainBrotli = brotliCompressSync(mainJs);
    expect(mainBrotli.length).toBeLessThanOrEqual(SiteConfig.BUDGETS.maxInitialJsBrotliBytes);

    // Zero em-dashes across every text artifact in dist/
    const textFiles = [
      "index.html",
      "privacy.html",
      "404.html",
      "robots.txt",
      "sitemap.xml",
      "llms.txt",
      "site.webmanifest",
      "_headers",
      "_redirects",
      "icons/favicon.svg",
    ];
    for (const rel of textFiles) {
      const content = readFileSync(path.join(DIST, rel), "utf8");
      expect(content.includes("\u2014")).toBe(false);
    }
  });
});
