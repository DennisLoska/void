import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { CloudflareConfig } from "../config/cloudflare.config";

export const REQUIRED_CLOUDFLARE_ARTIFACTS = Object.freeze([
  "index.html",
  "privacy.html",
  "404.html",
  "_headers",
  "_redirects",
  "robots.txt",
  "sitemap.xml",
  "llms.txt",
  "site.webmanifest",
] as const);

export interface PrepareCloudflareOptions {
  readonly rootDir?: string;
  readonly distDir?: string;
  readonly outDir?: string;
  readonly includeDomains?: boolean;
}

export interface PrepareCloudflareResult {
  readonly outDir: string;
  readonly workerDir: string;
  readonly assetsDir: string;
  readonly includeDomains: boolean;
}

function within(parent: string, child: string): boolean {
  const relative = path.relative(parent, child);
  return (
    relative === "" ||
    (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
  );
}

// Resolve existing ancestors too, so an output path through a symlink cannot erase sources.
function canonical(destination: string): string {
  if (existsSync(destination)) return realpathSync(destination);
  const parent = path.dirname(destination);
  if (parent === destination) return destination;
  return path.join(canonical(parent), path.basename(destination));
}

export function assertSafeCloudflareOut(outDir: string, rootDir: string): string {
  const resolvedOut = path.resolve(outDir);

  let existingInfo: ReturnType<typeof lstatSync> | null = null;
  try {
    existingInfo = lstatSync(resolvedOut);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | undefined)?.code;
    if (code !== "ENOENT") throw error;
  }

  const isExistingNonDirectory =
    existingInfo !== null &&
    (existingInfo.isSymbolicLink()
      ? !existsSync(resolvedOut) || !statSync(resolvedOut).isDirectory()
      : !existingInfo.isDirectory());

  const output = canonical(resolvedOut);
  const repoRoot = realpathSync(rootDir);
  const tmpRoot = realpathSync(tmpdir());
  const cloudflareRoot = path.join(repoRoot, ".cloudflare");

  if (
    isExistingNonDirectory ||
    within(output, repoRoot) ||
    within(output, tmpRoot) ||
    within(tmpRoot, output) ||
    output === cloudflareRoot ||
    (within(repoRoot, output) && !within(cloudflareRoot, output))
  ) {
    throw new Error(`Unsafe CLOUDFLARE_OUT: ${resolvedOut}`);
  }

  return resolvedOut;
}

export function validateDistArtifacts(distDir: string): void {
  if (!existsSync(distDir) || !statSync(distDir).isDirectory()) {
    throw new Error(
      `dist directory does not exist at ${distDir}. Run \`bun run build\` before \`bun run build:cf\`.`,
    );
  }

  const missing = REQUIRED_CLOUDFLARE_ARTIFACTS.filter(
    (artifact) => !existsSync(path.join(distDir, artifact)),
  );
  if (missing.length > 0) {
    throw new Error(
      `Missing required Cloudflare Pages artifacts in ${distDir}: ${missing.join(", ")}`,
    );
  }
}

export function prepareCloudflare(options: PrepareCloudflareOptions = {}): PrepareCloudflareResult {
  const rootDir = path.resolve(options.rootDir ?? path.resolve(import.meta.dirname, ".."));
  const distDir = path.resolve(options.distDir ?? path.join(rootDir, "dist"));
  const rawOut =
    options.outDir ?? process.env.CLOUDFLARE_OUT ?? path.join(rootDir, ".cloudflare", "output", "v1");
  const includeDomains =
    options.includeDomains ?? (process.env.CLOUDFLARE_INCLUDE_DOMAINS ?? "1") !== "0";

  validateDistArtifacts(distDir);
  const safeOut = assertSafeCloudflareOut(rawOut, rootDir);

  const workerDir = path.join(safeOut, "workers", "default");
  const assetsDir = path.join(workerDir, "assets");

  rmSync(safeOut, { recursive: true, force: true });
  mkdirSync(workerDir, { recursive: true });

  writeFileSync(
    path.join(safeOut, "config.json"),
    JSON.stringify(
      {
        producer: { name: CloudflareConfig.PROJECT_NAME, version: "1.0.0" },
        buildContext: { isPreview: false },
      },
      null,
      2,
    ) + "\n",
  );

  writeFileSync(
    path.join(workerDir, "worker.config.json"),
    JSON.stringify(CloudflareConfig.buildWorkerConfig(includeDomains), null, 2) + "\n",
  );

  cpSync(distDir, assetsDir, { recursive: true });

  // Workers Static Assets rejects absolute source URLs in _redirects ([100324]);
  // retain only relative redirect lines while host-level www redirects run at the edge.
  const workerRedirectsPath = path.join(assetsDir, "_redirects");
  if (existsSync(workerRedirectsPath)) {
    const relativeLines = readFileSync(workerRedirectsPath, "utf8")
      .split(/\r?\n/)
      .filter((line) => {
        const trimmed = line.trim();
        return trimmed.length === 0 || trimmed.startsWith("#") || trimmed.startsWith("/");
      });
    const sanitized =
      relativeLines.some((line) => line.trim().startsWith("/"))
        ? `${relativeLines.join("\n").trimEnd()}\n`
        : "# Relative redirects for Cloudflare Workers Static Assets (www-to-apex handled at edge)\n";
    writeFileSync(workerRedirectsPath, sanitized, "utf8");
  }

  return {
    outDir: safeOut,
    workerDir,
    assetsDir,
    includeDomains,
  };
}

if (import.meta.main) {
  const result = prepareCloudflare();
  console.log(
    `Prepared Cloudflare Build Output v1 -> ${result.outDir} (domains: ${result.includeDomains ? "enabled" : "disabled"})`,
  );
}
