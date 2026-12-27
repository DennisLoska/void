import { SiteConfig } from "./site.config";

export namespace CloudflareConfig {
  export const PROJECT_NAME = "loska";
  export const PRODUCTION_BRANCH = "master";
  export const COMPATIBILITY_DATE = "2026-12-27";

  export interface WorkerConfig {
    readonly name: string;
    readonly compatibilityDate: string;
    readonly assets: {
      readonly htmlHandling: "auto-trailing-slash" | "drop-trailing-slash" | "force-trailing-slash" | "none";
      readonly notFoundHandling: "404-page" | "single-page-application" | "none";
    };
    readonly domains?: readonly string[];
    readonly workersDev: boolean;
  }

  export function buildHeaders(inlineScriptHash?: string): string {
    const scriptSrc = inlineScriptHash
      ? `'self' '${inlineScriptHash}'`
      : "'self' 'unsafe-inline'";

    const csp = [
      "default-src 'self'",
      `script-src ${scriptSrc}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self'",
      "connect-src 'self'",
      "manifest-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
    ].join("; ");

    return [
      "/*",
      `  Content-Security-Policy: ${csp}`,
      "  X-Content-Type-Options: nosniff",
      "  X-Frame-Options: DENY",
      "  Referrer-Policy: strict-origin-when-cross-origin",
      "  Permissions-Policy: camera=(), geolocation=(), microphone=(), payment=()",
      "  Cross-Origin-Opener-Policy: same-origin",
      "  Cache-Control: public, max-age=0, must-revalidate",
      "",
      "/assets/*",
      "  Cache-Control: public, max-age=31536000, immutable",
      "",
      "/fonts/*",
      "  Cache-Control: public, max-age=31536000, immutable",
      "",
      "/paintings/*",
      "  Cache-Control: public, max-age=31536000, immutable",
      "",
      "/stickers/*",
      "  Cache-Control: public, max-age=31536000, immutable",
      "",
      "/gifs/*",
      "  Cache-Control: public, max-age=31536000, immutable",
      "",
      "/icons/*",
      "  Cache-Control: public, max-age=604800",
      "",
      "/og-card.png",
      "  Cache-Control: public, max-age=86400",
      "",
      "/robots.txt",
      "  Cache-Control: public, max-age=3600",
      "",
      "/sitemap.xml",
      "  Cache-Control: public, max-age=3600",
      "",
      "/llms.txt",
      "  Content-Type: text/markdown; charset=utf-8",
      "  Cache-Control: public, max-age=3600",
      "",
    ].join("\n");
  }

  export function buildRedirects(): string {
    return [
      "# Canonical www-to-apex redirects for both custom domains",
      `https://www.${SiteConfig.DOMAINS.primary}/* https://${SiteConfig.DOMAINS.primary}/:splat 301!`,
      ...SiteConfig.DOMAINS.alternate.map(
        (domain) => `https://www.${domain}/* https://${domain}/:splat 301!`,
      ),
      "",
    ].join("\n");
  }

  export function buildWorkerConfig(includeDomains = true): WorkerConfig {
    const allDomains = [SiteConfig.DOMAINS.primary, ...SiteConfig.DOMAINS.alternate].flatMap(
      (domain) => [domain, `www.${domain}`],
    );
    return {
      name: PROJECT_NAME,
      compatibilityDate: COMPATIBILITY_DATE,
      assets: {
        htmlHandling: "auto-trailing-slash",
        notFoundHandling: "404-page",
      },
      ...(includeDomains ? { domains: allDomains } : {}),
      workersDev: true,
    };
  }
}
