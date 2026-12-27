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
      "paintings/cosmic-eye.avif",
      "paintings/heidelberg-mist.avif",
      "paintings/alpine-lake.avif",
      "paintings/velvet-curtain.avif",
      "paintings/dither-acid-cloud.avif",
      "paintings/neon-ghost-bunny.avif",
      "paintings/xerox-pilgrim.avif",
      "paintings/tree-of-life.avif",
      "paintings/great-fish.avif",
      "paintings/narrow-gate.avif",
      "paintings/jacobs-ladder.avif",
      "paintings/clever-crow-cake.avif",
      "paintings/myko-mushroom.avif",
      "stickers/starry-bunny.svg",
      "stickers/cobalt-bear.svg",
      "stickers/hologram-prism.svg",
      "stickers/seraph-eye.svg",
      "stickers/myko-mushroom.svg",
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
    expect(indexHtml).toContain('href="/paintings/portal-monolith.avif" as="image"');
    expect(indexHtml).toContain('class="cutout-word-space">&nbsp;</span>');
    expect(indexHtml).toContain('aria-label="00 The Shore"');
    expect(indexHtml).toContain('aria-label="Email: d.loska@proton.me"');

    const notFoundHtml = readFileSync(path.join(DIST, "404.html"), "utf8");
    expect(notFoundHtml).toContain('content="noindex, nofollow"');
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
