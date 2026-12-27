import { SiteConfig } from "../../config/site.config";

export namespace Seo {
  export interface PageMeta {
    readonly path: string;
    readonly title: string;
    readonly description: string;
    readonly noIndex?: boolean;
    readonly ogImagePath?: string;
  }

  export function escapeHtml(value: string): string {
    return value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  export function canonicalUrl(origin: string, routePath: string): string {
    const base = SiteConfig.normalizeOrigin(origin);
    if (!routePath || routePath === "/") {
      return `${base}/`;
    }
    const clean = routePath.startsWith("/") ? routePath : `/${routePath}`;
    return `${base}${clean.replace(/\/+$/, "")}`;
  }

  export function buildJsonLd(origin: string): string {
    const base = SiteConfig.normalizeOrigin(origin);
    const sameAs = [
      ...SiteConfig.DOMAINS.alternate.map((domain) => `https://${domain}/`),
      SiteConfig.AUTHOR.github,
      SiteConfig.AUTHOR.linkedin,
      SiteConfig.AUTHOR.instagram,
    ];

    const payload = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Person",
          "@id": `${base}/#person`,
          name: SiteConfig.AUTHOR.name,
          alternateName: SiteConfig.AUTHOR.handle,
          url: `${base}/`,
          jobTitle: SiteConfig.AUTHOR.role,
          homeLocation: {
            "@type": "Place",
            name: SiteConfig.AUTHOR.location,
          },
          email: `mailto:${SiteConfig.AUTHOR.email}`,
          sameAs,
          knowsAbout: [
            "TypeScript",
            "Local-first software architecture",
            "WebGL2 and PixiJS",
            "Linux and Omarchy",
            "Cloudflare Pages",
          ],
        },
        {
          "@type": "WebSite",
          "@id": `${base}/#website`,
          url: `${base}/`,
          name: SiteConfig.SITE_NAME,
          description: SiteConfig.DEFAULT_DESCRIPTION,
          inLanguage: "en",
          publisher: { "@id": `${base}/#person` },
        },
      ],
    };

    return JSON.stringify(payload).replaceAll("<", "\\u003c");
  }

  export function buildHeadTags(origin: string, meta: PageMeta): string {
    const canonical = canonicalUrl(origin, meta.path);
    const ogImage = `${SiteConfig.normalizeOrigin(origin)}${meta.ogImagePath ?? "/og-card.png"}`;
    const robots = meta.noIndex ? "noindex, nofollow" : "index, follow, max-image-preview:large";

    return [
      `<title>${escapeHtml(meta.title)}</title>`,
      `<meta name="description" content="${escapeHtml(meta.description)}">`,
      `<meta name="author" content="${escapeHtml(SiteConfig.AUTHOR.name)}">`,
      `<meta name="robots" content="${robots}">`,
      `<link rel="canonical" href="${escapeHtml(canonical)}">`,
      `<meta property="og:type" content="website">`,
      `<meta property="og:site_name" content="${escapeHtml(SiteConfig.SITE_NAME)}">`,
      `<meta property="og:title" content="${escapeHtml(meta.title)}">`,
      `<meta property="og:description" content="${escapeHtml(meta.description)}">`,
      `<meta property="og:url" content="${escapeHtml(canonical)}">`,
      `<meta property="og:image" content="${escapeHtml(ogImage)}">`,
      `<meta property="og:image:width" content="1200">`,
      `<meta property="og:image:height" content="630">`,
      `<meta property="og:image:alt" content="Dennis Loska - Software Engineer in Berlin">`,
      `<meta property="og:locale" content="en_US">`,
      `<meta name="twitter:card" content="summary_large_image">`,
      `<meta name="twitter:title" content="${escapeHtml(meta.title)}">`,
      `<meta name="twitter:description" content="${escapeHtml(meta.description)}">`,
      `<meta name="twitter:image" content="${escapeHtml(ogImage)}">`,
      `<script type="application/ld+json">${buildJsonLd(origin)}</script>`,
    ].join("\n    ");
  }

  export function buildRobotsTxt(origin: string): string {
    const base = SiteConfig.normalizeOrigin(origin);
    return `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`;
  }

  export function buildSitemapXml(origin: string, lastmod: string): string {
    const urls = SiteConfig.ROUTES.map((route, idx) => {
      const loc = canonicalUrl(origin, route);
      const priority = idx === 0 ? "1.0" : "0.4";
      return [
        "  <url>",
        `    <loc>${escapeHtml(loc)}</loc>`,
        `    <lastmod>${escapeHtml(lastmod)}</lastmod>`,
        "    <changefreq>monthly</changefreq>",
        `    <priority>${priority}</priority>`,
        "  </url>",
      ].join("\n");
    }).join("\n");

    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      urls,
      "</urlset>",
      "",
    ].join("\n");
  }

  export function buildLlmsTxt(origin: string): string {
    const base = SiteConfig.normalizeOrigin(origin);
    return [
      "# Dennis Loska",
      "",
      `> ${SiteConfig.DEFAULT_DESCRIPTION}`,
      "",
      `- Primary site: ${base}/`,
      ...SiteConfig.DOMAINS.alternate.map((d) => `- Mirror domain: https://${d}/`),
      `- Privacy: ${base}/privacy`,
      `- GitHub: ${SiteConfig.AUTHOR.github}`,
      `- LinkedIn: ${SiteConfig.AUTHOR.linkedin}`,
      `- Contact: mailto:${SiteConfig.AUTHOR.email}`,
      "",
      "## Summary",
      "- Software engineer based in Berlin, Germany.",
      "- Focuses on TypeScript, local-first software, Linux/Omarchy ergonomics, WebGL2/PixiJS generative cinema, and quiet software design.",
      "- Guides craft by simplicity, local sovereignty, and the balance between Grace and the Razor.",
      "",
    ].join("\n");
  }

  export function buildManifest(): string {
    return (
      JSON.stringify(
        {
          name: SiteConfig.SITE_NAME,
          short_name: "Loska",
          description: SiteConfig.DEFAULT_DESCRIPTION,
          start_url: "/",
          display: "standalone",
          background_color: "#090D16",
          theme_color: "#090D16",
          icons: [
            { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
          ],
        },
        null,
        2,
      ) + "\n"
    );
  }
}
