import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { build as viteBuild } from "vite";
import { CloudflareConfig } from "../config/cloudflare.config";
import { SiteConfig } from "../config/site.config";
import { Seo } from "../src/domain/Seo";

const ROOT = path.resolve(import.meta.dirname, "..");
const DIST = path.resolve(process.env.LOSKA_OUT || path.join(ROOT, "dist"));
const ORIGIN = SiteConfig.normalizeOrigin(process.env.SITE_CANONICAL_URL);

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

  const head = Seo.buildHeadTags(ORIGIN, {
    path: "/",
    title: SiteConfig.DEFAULT_TITLE,
    description: SiteConfig.DEFAULT_DESCRIPTION,
  });

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    ${head}
  </head>
  <body>
    <main><h1>Dennis Loska</h1><p>${Seo.escapeHtml(SiteConfig.DEFAULT_DESCRIPTION)}</p></main>
  </body>
</html>
`;

  writeFileSync(path.join(DIST, "index.html"), html, "utf8");
  writeFileSync(path.join(DIST, "privacy.html"), html, "utf8");
  writeFileSync(path.join(DIST, "404.html"), html, "utf8");
  writeFileSync(path.join(DIST, "robots.txt"), Seo.buildRobotsTxt(ORIGIN), "utf8");
  writeFileSync(
    path.join(DIST, "sitemap.xml"),
    Seo.buildSitemapXml(ORIGIN, new Date().toISOString().slice(0, 10)),
    "utf8",
  );
  writeFileSync(path.join(DIST, "llms.txt"), Seo.buildLlmsTxt(ORIGIN), "utf8");
  writeFileSync(path.join(DIST, "site.webmanifest"), Seo.buildManifest(), "utf8");
  writeFileSync(path.join(DIST, "_headers"), CloudflareConfig.buildHeaders(), "utf8");
  writeFileSync(path.join(DIST, "_redirects"), CloudflareConfig.buildRedirects(), "utf8");
  console.log(`Built foundation stub into ${DIST}`);
}

await run();
