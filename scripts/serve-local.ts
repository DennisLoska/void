import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import { brotliCompressSync, constants as zlibConstants, gzipSync } from "node:zlib";

export interface LocalServerOptions {
  readonly distDir?: string;
  readonly host?: string;
  readonly port?: number;
}

export interface LocalServerHandle {
  readonly url: string;
  readonly host: string;
  readonly port: number;
  stop(): Promise<void>;
}

interface HeaderRule {
  readonly pattern: string;
  readonly regex: RegExp;
  readonly headers: ReadonlyArray<{ readonly name: string; readonly value: string; readonly detach: boolean }>;
}

interface EncodedAsset {
  readonly mtimeMs: number;
  readonly size: number;
  readonly raw: Uint8Array<ArrayBuffer>;
  readonly gzip: Uint8Array<ArrayBuffer> | null;
  readonly br: Uint8Array<ArrayBuffer> | null;
  readonly etagBase: string;
  readonly compressible: boolean;
  readonly contentType: string;
}

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".wasm": "application/wasm",
};

const COMPRESSIBLE_EXTS = new Set([
  ".html",
  ".css",
  ".js",
  ".mjs",
  ".json",
  ".webmanifest",
  ".svg",
  ".xml",
  ".txt",
  ".md",
]);

function isWithin(parent: string, child: string): boolean {
  const rel = path.relative(parent, child);
  return rel === "" || (rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function compileRulePattern(pattern: string): RegExp {
  const normalized = pattern.startsWith("/") ? pattern : `/${pattern}`;
  const regexSource = normalized
    .split("*")
    .map((part) => escapeRegex(part))
    .join(".*");
  return new RegExp(`^${regexSource}$`);
}

export function parseCloudflareHeaders(content: string): HeaderRule[] {
  const rules: HeaderRule[] = [];
  let currentPattern: string | null = null;
  let currentHeaders: Array<{ name: string; value: string; detach: boolean }> = [];

  const flush = (): void => {
    if (currentPattern !== null && currentHeaders.length > 0) {
      rules.push({
        pattern: currentPattern,
        regex: compileRulePattern(currentPattern),
        headers: currentHeaders,
      });
    }
    currentPattern = null;
    currentHeaders = [];
  };

  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const isIndented = rawLine.startsWith(" ") || rawLine.startsWith("\t");
    if (!isIndented) {
      flush();
      currentPattern = trimmed;
      continue;
    }

    if (currentPattern === null) {
      continue;
    }

    if (trimmed.startsWith("!")) {
      const detachName = trimmed.slice(1).trim();
      if (detachName) {
        currentHeaders.push({ name: detachName, value: "", detach: true });
      }
      continue;
    }

    const sepIndex = trimmed.indexOf(":");
    if (sepIndex <= 0) {
      continue;
    }
    const name = trimmed.slice(0, sepIndex).trim();
    const value = trimmed.slice(sepIndex + 1).trim();
    if (name) {
      currentHeaders.push({ name, value, detach: false });
    }
  }

  flush();
  return rules;
}

function applyHeaderRules(headers: Headers, requestPath: string, rules: readonly HeaderRule[]): void {
  for (const rule of rules) {
    if (!rule.regex.test(requestPath)) continue;
    for (const entry of rule.headers) {
      if (entry.detach) {
        headers.delete(entry.name);
      } else {
        headers.set(entry.name, entry.value);
      }
    }
  }
}

function negotiateEncoding(acceptEncoding: string | null): "br" | "gzip" | null {
  if (!acceptEncoding) return null;
  let brQ = 0;
  let gzipQ = 0;
  let wildcardQ = 0;

  for (const rawPart of acceptEncoding.split(",")) {
    const part = rawPart.trim().toLowerCase();
    if (!part) continue;
    const segments = part.split(";").map((s) => s.trim());
    const token = segments[0];
    if (!token) continue;
    let q = 1;
    for (const seg of segments.slice(1)) {
      if (seg.startsWith("q=")) {
        const parsed = Number.parseFloat(seg.slice(2));
        if (Number.isFinite(parsed)) {
          q = Math.max(0, Math.min(1, parsed));
        }
      }
    }
    if (token === "br") brQ = q;
    else if (token === "gzip") gzipQ = q;
    else if (token === "*") wildcardQ = q;
  }

  const effectiveBr = brQ > 0 ? brQ : wildcardQ;
  const effectiveGzip = gzipQ > 0 ? gzipQ : wildcardQ;

  if (effectiveBr <= 0 && effectiveGzip <= 0) return null;
  if (effectiveBr >= effectiveGzip && effectiveBr > 0) return "br";
  if (effectiveGzip > 0) return "gzip";
  return null;
}

function extractRawPathname(rawUrl: string): string {
  const schemeEnd = rawUrl.indexOf("://");
  const pathStart = schemeEnd >= 0 ? rawUrl.indexOf("/", schemeEnd + 3) : 0;
  const rawPathAndQuery = pathStart >= 0 ? rawUrl.slice(pathStart) : "/";
  const queryIndex = rawPathAndQuery.indexOf("?");
  const hashIndex = rawPathAndQuery.indexOf("#");
  let end = rawPathAndQuery.length;
  if (queryIndex >= 0 && queryIndex < end) end = queryIndex;
  if (hashIndex >= 0 && hashIndex < end) end = hashIndex;
  return rawPathAndQuery.slice(0, end) || "/";
}

function validateAndDecodePathname(rawUrl: string): { ok: true; pathname: string } | { ok: false; status: number } {
  const rawPathname = extractRawPathname(rawUrl);

  // Reject raw null bytes, backslashes, and encoded traversal before URL normalization can hide them.
  if (
    rawPathname.includes("\0") ||
    rawPathname.includes("\\") ||
    /%00/i.test(rawPathname) ||
    /%5c/i.test(rawPathname) ||
    /(?:^|\/)(?:\.\.|%2e%2e|%2e\.|\.%2e)(?:\/|$)/i.test(rawPathname)
  ) {
    return { ok: false, status: 400 };
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(rawPathname);
  } catch {
    return { ok: false, status: 400 };
  }

  if (
    decoded.includes("\0") ||
    decoded.includes("\\") ||
    /(?:^|\/)\.\.(?:\/|$)/.test(decoded) ||
    /%2e%2e/i.test(decoded)
  ) {
    return { ok: false, status: 400 };
  }

  const normalized = decoded.startsWith("/") ? decoded : `/${decoded}`;
  return { ok: true, pathname: normalized };
}

function safeResolveFile(canonicalDist: string, relativeCandidates: readonly string[]): {
  status: "found";
  filePath: string;
} | {
  status: "forbidden";
} | {
  status: "missing";
} {
  for (const rel of relativeCandidates) {
    const cleanRel = rel.replace(/^\/+/, "");
    const candidate = path.resolve(canonicalDist, cleanRel);
    if (!isWithin(canonicalDist, candidate)) {
      return { status: "forbidden" };
    }

    let lstat;
    try {
      lstat = lstatSync(candidate);
    } catch {
      continue;
    }

    let realFile: string;
    try {
      realFile = realpathSync(candidate);
    } catch {
      if (lstat.isSymbolicLink()) {
        return { status: "forbidden" };
      }
      continue;
    }

    if (!isWithin(canonicalDist, realFile)) {
      return { status: "forbidden" };
    }

    const st = statSync(realFile);
    if (st.isFile()) {
      return { status: "found", filePath: realFile };
    }
  }

  return { status: "missing" };
}

function candidatePathsForRoute(pathname: string): string[] {
  if (pathname === "/") {
    return ["index.html"];
  }

  const stripped = pathname.replace(/^\/+/, "");
  if (pathname.endsWith("/")) {
    const trimmed = stripped.replace(/\/+$/, "");
    return trimmed ? [`${trimmed}/index.html`, `${trimmed}.html`] : ["index.html"];
  }

  const ext = path.extname(stripped);
  if (ext) {
    return [stripped];
  }

  return [stripped, `${stripped}.html`, `${stripped}/index.html`];
}

function mimeForFile(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] ?? "application/octet-stream";
}

function isCompressibleFile(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return COMPRESSIBLE_EXTS.has(ext);
}

export function startLocalServer(options: LocalServerOptions = {}): LocalServerHandle {
  const rootDir = path.resolve(import.meta.dirname, "..");
  const distDir = path.resolve(options.distDir ?? path.join(rootDir, "dist"));
  if (!existsSync(distDir) || !statSync(distDir).isDirectory()) {
    throw new Error(`dist directory does not exist: ${distDir}. Run \`bun run build\` first.`);
  }

  const canonicalDist = realpathSync(distDir);
  const host = options.host ?? process.env.LOSKA_HOST ?? "127.0.0.1";
  const parsedEnvPort = Number.parseInt(process.env.LOSKA_PORT ?? "4173", 10);
  const port = options.port ?? (Number.isFinite(parsedEnvPort) ? parsedEnvPort : 4173);

  const headersFile = path.join(canonicalDist, "_headers");
  const headerRules: HeaderRule[] = existsSync(headersFile)
    ? parseCloudflareHeaders(readFileSync(headersFile, "utf8"))
    : [];

  const assetCache = new Map<string, EncodedAsset>();

  const loadAsset = (filePath: string): EncodedAsset => {
    const st = statSync(filePath);
    const cached = assetCache.get(filePath);
    if (cached && cached.mtimeMs === st.mtimeMs && cached.size === st.size) {
      return cached;
    }

    const rawBuffer = readFileSync(filePath);
    const raw = new Uint8Array(rawBuffer);
    const compressible = isCompressibleFile(filePath);
    const br = compressible
      ? new Uint8Array(
          brotliCompressSync(rawBuffer, {
            params: {
              [zlibConstants.BROTLI_PARAM_QUALITY]: 11,
              [zlibConstants.BROTLI_PARAM_SIZE_HINT]: rawBuffer.byteLength,
            },
          }),
        )
      : null;
    const gzip = compressible ? new Uint8Array(gzipSync(rawBuffer, { level: 9 })) : null;
    const digest = createHash("sha256").update(rawBuffer).digest("hex").slice(0, 16);

    const entry: EncodedAsset = {
      mtimeMs: st.mtimeMs,
      size: st.size,
      raw,
      gzip,
      br,
      etagBase: digest,
      compressible,
      contentType: mimeForFile(filePath),
    };
    assetCache.set(filePath, entry);
    return entry;
  };

  const buildAssetResponse = (
    req: Request,
    requestPath: string,
    filePath: string,
    status: number,
  ): Response => {
    const asset = loadAsset(filePath);
    const headers = new Headers();
    headers.set("Content-Type", asset.contentType);
    applyHeaderRules(headers, requestPath, headerRules);

    const preferredEncoding = asset.compressible
      ? negotiateEncoding(req.headers.get("accept-encoding"))
      : null;

    let body: Uint8Array<ArrayBuffer> = asset.raw;
    let etagSuffix = "";

    if (asset.compressible) {
      headers.set("Vary", "Accept-Encoding");
      if (preferredEncoding === "br" && asset.br) {
        body = asset.br;
        headers.set("Content-Encoding", "br");
        etagSuffix = "-br";
      } else if (preferredEncoding === "gzip" && asset.gzip) {
        body = asset.gzip;
        headers.set("Content-Encoding", "gzip");
        etagSuffix = "-gzip";
      }
    }

    const etag = `"${asset.etagBase}${etagSuffix}"`;
    headers.set("ETag", etag);
    headers.set("Content-Length", String(body.byteLength));

    if (status === 200 && req.headers.get("if-none-match") === etag) {
      return new Response(null, { status: 304, headers });
    }

    if (req.method === "HEAD") {
      return new Response(null, { status, headers });
    }

    return new Response(body, { status, headers });
  };

  const server = Bun.serve({
    hostname: host,
    port,
    fetch(req) {
      if (req.method !== "GET" && req.method !== "HEAD") {
        const headers = new Headers({
          Allow: "GET, HEAD",
          "Content-Type": "text/plain; charset=utf-8",
        });
        applyHeaderRules(headers, "/", headerRules);
        return new Response("Method Not Allowed", { status: 405, headers });
      }

      const validated = validateAndDecodePathname(req.url);
      if (!validated.ok) {
        const headers = new Headers({ "Content-Type": "text/plain; charset=utf-8" });
        applyHeaderRules(headers, "/", headerRules);
        return new Response("Bad Request", { status: validated.status, headers });
      }

      const pathname = validated.pathname;

      // Never expose Cloudflare metadata control files over HTTP.
      if (pathname === "/_headers" || pathname === "/_redirects") {
        const notFound = safeResolveFile(canonicalDist, ["404.html"]);
        if (notFound.status === "found") {
          return buildAssetResponse(req, pathname, notFound.filePath, 404);
        }
        return new Response("Not Found", { status: 404 });
      }

      const resolved = safeResolveFile(canonicalDist, candidatePathsForRoute(pathname));
      if (resolved.status === "forbidden") {
        const headers = new Headers({ "Content-Type": "text/plain; charset=utf-8" });
        applyHeaderRules(headers, pathname, headerRules);
        return new Response("Forbidden", { status: 403, headers });
      }

      if (resolved.status === "found") {
        return buildAssetResponse(req, pathname, resolved.filePath, 200);
      }

      const notFound = safeResolveFile(canonicalDist, ["404.html"]);
      if (notFound.status === "found") {
        return buildAssetResponse(req, pathname, notFound.filePath, 404);
      }

      const headers = new Headers({ "Content-Type": "text/plain; charset=utf-8" });
      applyHeaderRules(headers, pathname, headerRules);
      return new Response("Not Found", { status: 404, headers });
    },
  });

  const boundPort = server.port ?? port;
  const boundHost = server.hostname ?? host;
  const url = `http://${boundHost}:${boundPort}`;

  return {
    url,
    host: boundHost,
    port: boundPort,
    async stop() {
      await server.stop(true);
    },
  };
}

if (import.meta.main) {
  const handle = startLocalServer();
  console.log(`loska local static server listening on ${handle.url}`);

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}, stopping server...`);
    await handle.stop();
    process.exit(0);
  };

  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
}
