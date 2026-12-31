import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import {
  assertSafeCloudflareOut,
  prepareCloudflare,
  REQUIRED_CLOUDFLARE_ARTIFACTS,
} from "../../scripts/prepare-cloudflare";
import { startLocalServer } from "../../scripts/serve-local";
import type { LocalServerHandle } from "../../scripts/serve-local";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const DIST = path.join(ROOT, "dist");

interface RawHttpResponse {
  readonly status: number;
  readonly headers: http.IncomingHttpHeaders;
  readonly body: Buffer;
}

function rawRequest(
  host: string,
  port: number,
  requestPath: string,
  options: { method?: string; headers?: Record<string, string> } = {},
): Promise<RawHttpResponse> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host,
        port,
        path: requestPath,
        method: options.method ?? "GET",
        headers: options.headers ?? {},
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks),
          });
        });
      },
    );
    req.on("error", reject);
    req.end();
  });
}

describe("serve-local static production server", () => {
  let server: LocalServerHandle;
  let indexRaw: Buffer;
  let privacyRaw: Buffer;
  let notFoundRaw: Buffer;
  let mainJsPath: string;

  beforeAll(() => {
    if (!existsSync(DIST)) {
      throw new Error("dist/ must be built before running integration tests (`bun run build`).");
    }
    server = startLocalServer({ distDir: DIST, host: "127.0.0.1", port: 0 });
    indexRaw = readFileSync(path.join(DIST, "index.html"));
    privacyRaw = readFileSync(path.join(DIST, "privacy.html"));
    notFoundRaw = readFileSync(path.join(DIST, "404.html"));

    const assetsDir = path.join(DIST, "assets");
    const mainJs = readdirSync(assetsDir).find((name) => /^main-.*\.js$/.test(name));
    if (!mainJs) {
      throw new Error("Expected a main-*.js bundle in dist/assets/");
    }
    mainJsPath = `/assets/${mainJs}`;
  });

  afterAll(async () => {
    await server.stop();
  });

  test("negotiates Brotli compression with accurate Content-Length, Vary, and ETag", async () => {
    const res = await rawRequest(server.host, server.port, "/", {
      headers: { "Accept-Encoding": "gzip, deflate, br" },
    });

    expect(res.status).toBe(200);
    expect(res.headers["content-encoding"]).toBe("br");
    expect(res.headers.vary).toBe("Accept-Encoding");
    expect(Number(res.headers["content-length"])).toBe(res.body.byteLength);
    expect(res.headers.etag).toMatch(/^"[a-f0-9]+-br"$/);

    const decoded = brotliDecompressSync(res.body);
    expect(decoded.equals(indexRaw)).toBe(true);

    // Conditional request with matching ETag returns 304 Not Modified.
    const cached = await rawRequest(server.host, server.port, "/", {
      headers: {
        "Accept-Encoding": "br",
        "If-None-Match": String(res.headers.etag),
      },
    });
    expect(cached.status).toBe(304);
    expect(cached.body.byteLength).toBe(0);
  });

  test("negotiates Gzip compression when br is not accepted", async () => {
    const res = await rawRequest(server.host, server.port, "/", {
      headers: { "Accept-Encoding": "gzip" },
    });

    expect(res.status).toBe(200);
    expect(res.headers["content-encoding"]).toBe("gzip");
    expect(res.headers.vary).toBe("Accept-Encoding");
    expect(Number(res.headers["content-length"])).toBe(res.body.byteLength);

    const decoded = gunzipSync(res.body);
    expect(decoded.equals(indexRaw)).toBe(true);
  });

  test("serves uncompressed fallback when Accept-Encoding is identity or omitted", async () => {
    const res = await rawRequest(server.host, server.port, "/", {
      headers: { "Accept-Encoding": "identity" },
    });

    expect(res.status).toBe(200);
    expect(res.headers["content-encoding"]).toBeUndefined();
    expect(res.headers.vary).toBe("Accept-Encoding");
    expect(Number(res.headers["content-length"])).toBe(indexRaw.byteLength);
    expect(res.body.equals(indexRaw)).toBe(true);
  });

  test("supports HEAD requests and rejects unsupported HTTP methods", async () => {
    const head = await rawRequest(server.host, server.port, "/", {
      method: "HEAD",
      headers: { "Accept-Encoding": "br" },
    });
    expect(head.status).toBe(200);
    expect(head.headers["content-encoding"]).toBe("br");
    expect(Number(head.headers["content-length"])).toBeGreaterThan(0);
    expect(head.body.byteLength).toBe(0);

    const post = await rawRequest(server.host, server.port, "/", { method: "POST" });
    expect(post.status).toBe(405);
    expect(post.headers.allow).toBe("GET, HEAD");
  });

  test("applies Cloudflare _headers security and per-path cache rules", async () => {
    const home = await rawRequest(server.host, server.port, "/", {
      headers: { "Accept-Encoding": "identity" },
    });
    expect(home.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(home.headers["x-content-type-options"]).toBe("nosniff");
    expect(home.headers["x-frame-options"]).toBe("DENY");
    expect(home.headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(home.headers["cross-origin-opener-policy"]).toBe("same-origin");
    expect(home.headers["cache-control"]).toBe("public, max-age=0, must-revalidate");

    const js = await rawRequest(server.host, server.port, mainJsPath, {
      headers: { "Accept-Encoding": "br" },
    });
    expect(js.status).toBe(200);
    expect(js.headers["content-encoding"]).toBe("br");
    expect(js.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
    expect(js.headers["x-content-type-options"]).toBe("nosniff");

    const llms = await rawRequest(server.host, server.port, "/llms.txt", {
      headers: { "Accept-Encoding": "identity" },
    });
    expect(llms.status).toBe(200);
    expect(llms.headers["content-type"]).toBe("text/markdown; charset=utf-8");
    expect(llms.headers["cache-control"]).toBe("public, max-age=3600");
  });

  test("routes clean URLs (/privacy, /privacy/) and returns 404.html for unknown routes", async () => {
    const privacy = await rawRequest(server.host, server.port, "/privacy", {
      headers: { "Accept-Encoding": "identity" },
    });
    expect(privacy.status).toBe(200);
    expect(privacy.headers["content-type"]).toBe("text/html; charset=utf-8");
    expect(privacy.body.equals(privacyRaw)).toBe(true);

    const privacySlash = await rawRequest(server.host, server.port, "/privacy/", {
      headers: { "Accept-Encoding": "identity" },
    });
    expect(privacySlash.status).toBe(200);
    expect(privacySlash.body.equals(privacyRaw)).toBe(true);

    const missing = await rawRequest(server.host, server.port, "/does-not-exist", {
      headers: { "Accept-Encoding": "identity" },
    });
    expect(missing.status).toBe(404);
    expect(missing.headers["content-type"]).toBe("text/html; charset=utf-8");
    expect(missing.body.equals(notFoundRaw)).toBe(true);

    const controlFile = await rawRequest(server.host, server.port, "/_headers", {
      headers: { "Accept-Encoding": "identity" },
    });
    expect(controlFile.status).toBe(404);
  });

  test("keeps /cv unpublished and omits CV and LinkedIn links from the main site", async () => {
    const home = indexRaw.toString();
    expect(home).not.toContain('href="/cv"');
    expect(home.toLowerCase()).not.toContain("linkedin");
    expect(home).toContain("mailto:codefree@proton.me");

    const contactSection = home.match(/<div id="contact"[\s\S]*?<\/div>/)?.[0] ?? "";
    expect(contactSection).toContain("mailto:codefree@proton.me");
    expect(contactSection).not.toContain("https://github.com/DennisLoska");

    for (const unpublished of ["/cv", "/cv/", "/cv/Dennis-Loska-CV.pdf", "/cv/Dennis-Loska-CV.docx"]) {
      const response = await rawRequest(server.host, server.port, unpublished);
      expect(response.status).toBe(404);
    }
  });

  test("blocks path traversal, null bytes, and escaping symlinks", async () => {
    const dotDot = await rawRequest(server.host, server.port, "/../package.json");
    expect([400, 403, 404]).toContain(dotDot.status);

    const encodedDotDot = await rawRequest(server.host, server.port, "/%2e%2e/package.json");
    expect([400, 403, 404]).toContain(encodedDotDot.status);

    const nullByte = await rawRequest(server.host, server.port, "/index.html%00.txt");
    expect([400, 403, 404]).toContain(nullByte.status);

    // Verify symlinks escaping dist/ are rejected with 403.
    const sandboxDist = mkdtempSync(path.join(tmpdir(), "loska-symlink-dist-"));
    let sandboxServer: LocalServerHandle | null = null;
    try {
      cpSync(DIST, sandboxDist, { recursive: true });
      symlinkSync(path.join(ROOT, "package.json"), path.join(sandboxDist, "escape.json"));
      sandboxServer = startLocalServer({ distDir: sandboxDist, host: "127.0.0.1", port: 0 });
      const escaped = await rawRequest(sandboxServer.host, sandboxServer.port, "/escape.json");
      expect(escaped.status).toBe(403);
    } finally {
      if (sandboxServer) await sandboxServer.stop();
      rmSync(sandboxDist, { recursive: true, force: true });
    }
  });
});

describe("prepare-cloudflare Build Output v1 packager", () => {
  const testOut = path.join(ROOT, ".cloudflare", "test-output-v1");

  afterAll(() => {
    rmSync(testOut, { recursive: true, force: true });
  });

  test("packages Build Output v1 with dual domains and required static assets", () => {
    const result = prepareCloudflare({
      rootDir: ROOT,
      distDir: DIST,
      outDir: testOut,
      includeDomains: true,
    });

    expect(result.outDir).toBe(testOut);
    expect(existsSync(path.join(testOut, "config.json"))).toBe(true);
    expect(existsSync(path.join(result.workerDir, "worker.config.json"))).toBe(true);

    const configJson = JSON.parse(readFileSync(path.join(testOut, "config.json"), "utf8")) as {
      producer: { name: string };
    };
    expect(configJson.producer.name).toBe("void");

    const workerConfig = JSON.parse(
      readFileSync(path.join(result.workerDir, "worker.config.json"), "utf8"),
    ) as {
      name: string;
      domains?: string[];
      assets: { htmlHandling: string; notFoundHandling: string };
    };
    expect(workerConfig.name).toBe("void");
    expect(workerConfig.domains).toEqual(["void.telendil.com"]);
    expect(workerConfig.assets.htmlHandling).toBe("auto-trailing-slash");
    expect(workerConfig.assets.notFoundHandling).toBe("404-page");

    for (const artifact of REQUIRED_CLOUDFLARE_ARTIFACTS) {
      expect(existsSync(path.join(result.assetsDir, artifact))).toBe(true);
    }
  });

  test("supports omitting domains when includeDomains is false", () => {
    const result = prepareCloudflare({
      rootDir: ROOT,
      distDir: DIST,
      outDir: testOut,
      includeDomains: false,
    });

    const workerConfig = JSON.parse(
      readFileSync(path.join(result.workerDir, "worker.config.json"), "utf8"),
    ) as { domains?: string[] };
    expect(workerConfig.domains).toBeUndefined();
  });

  test("refuses unsafe CLOUDFLARE_OUT inside repo source dirs, repo root, or /tmp", () => {
    expect(() => assertSafeCloudflareOut(path.join(ROOT, "src", "unsafe"), ROOT)).toThrow(
      /Unsafe CLOUDFLARE_OUT/,
    );
    expect(() => assertSafeCloudflareOut(ROOT, ROOT)).toThrow(/Unsafe CLOUDFLARE_OUT/);
    expect(() => assertSafeCloudflareOut(path.join(ROOT, ".cloudflare"), ROOT)).toThrow(
      /Unsafe CLOUDFLARE_OUT/,
    );
    expect(() => assertSafeCloudflareOut(tmpdir(), ROOT)).toThrow(/Unsafe CLOUDFLARE_OUT/);
    expect(() => assertSafeCloudflareOut(path.join(tmpdir(), "loska-cf-out"), ROOT)).toThrow(
      /Unsafe CLOUDFLARE_OUT/,
    );
  });
});
