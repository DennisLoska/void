import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { brotliCompressSync, constants as zlibConstants, gzipSync } from "node:zlib";
import { SiteConfig } from "../config/site.config";

const ROOT = path.resolve(import.meta.dirname, "..");
const DIST = path.resolve(process.env.LOSKA_OUT || path.join(ROOT, "dist"));

const SOURCE_SCAN_DIRS = ["config", "cv", "data", "src", "assets", "scripts", "tests", "docs", ".github"];
const ROOT_FILES = [
  "AGENTS.md",
  "README.md",
  "package.json",
  "vite.config.ts",
  "eslint.config.mjs",
  "tsconfig.json",
  "tsconfig.scripts.json",
];

const TEXT_EXTENSIONS = new Set([
  ".ts",
  ".mts",
  ".mjs",
  ".js",
  ".css",
  ".html",
  ".json",
  ".md",
  ".yml",
  ".yaml",
  ".svg",
  ".xml",
  ".txt",
  ".webmanifest",
]);

const TEXT_FILENAMES = new Set(["_headers", "_redirects"]);

const REQUIRED_DIST_FILES = [
  "robots.txt",
  "sitemap.xml",
  "llms.txt",
  "site.webmanifest",
  "_headers",
  "_redirects",
  "index.html",
  "privacy.html",
  "404.html",
  "favicon.ico",
  "favicon-16x16.png",
  "favicon-32x32.png",
  "apple-touch-icon.png",
  "icon-192.png",
  "icon-512.png",
] as const;

const EMDASH = "\u2014";

interface SecretRule {
  readonly label: string;
  readonly regex: RegExp;
}

const SECRET_RULES: readonly SecretRule[] = [
  { label: "sk- token", regex: /\bsk-[A-Za-z0-9_-]{16,}\b/g },
  { label: "ghp_ token", regex: /\bghp_[A-Za-z0-9]{20,}\b/g },
  { label: "github_pat_ token", regex: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g },
  { label: "AIza API key", regex: /\bAIza[0-9A-Za-z_-]{20,}\b/g },
  { label: "PRIVATE KEY block", regex: /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/g },
];

// Synthetic redaction unit-test fixture in tests/unit/foundation.test.ts.
const ALLOWED_TEST_SECRET_FIXTURES = new Map<string, ReadonlySet<string>>([
  ["tests/unit/foundation.test.ts", new Set([["sk", "secretvalue12345678"].join("-")])],
]);

const RUNTIME_SPECIFIER_LEAK = /["'`](?:node|bun):[a-z0-9_/-]+["'`]/gi;

interface SizeRow {
  readonly label: string;
  readonly raw: number;
  readonly gzip: number;
  readonly brotli: number;
  readonly budgetLabel: string;
  readonly passed: boolean;
}

function isTextFile(filePath: string): boolean {
  const base = path.basename(filePath);
  if (TEXT_FILENAMES.has(base)) return true;
  return TEXT_EXTENSIONS.has(path.extname(base).toLowerCase());
}

function collectFiles(dir: string): string[] {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return [];
  const results: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...collectFiles(full));
    } else if (st.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function compressSizes(buffer: Buffer): { raw: number; gzip: number; brotli: number } {
  const gzip = gzipSync(buffer, { level: 9 }).byteLength;
  const brotli = brotliCompressSync(buffer, {
    params: {
      [zlibConstants.BROTLI_PARAM_QUALITY]: 11,
      [zlibConstants.BROTLI_PARAM_SIZE_HINT]: buffer.byteLength,
    },
  }).byteLength;
  return { raw: buffer.byteLength, gzip, brotli };
}

function sumCompressedFiles(files: readonly string[]): { raw: number; gzip: number; brotli: number } {
  let raw = 0;
  let gzip = 0;
  let brotli = 0;
  for (const file of files) {
    const sizes = compressSizes(readFileSync(file));
    raw += sizes.raw;
    gzip += sizes.gzip;
    brotli += sizes.brotli;
  }
  return { raw, gzip, brotli };
}

function scanTextContent(
  relPath: string,
  text: string,
  failures: string[],
  checkEmdash = true,
): void {
  if (checkEmdash && text.includes(EMDASH)) {
    failures.push(`Forbidden em-dash (U+2014) found in ${relPath}`);
  }

  const allowedFixtures = ALLOWED_TEST_SECRET_FIXTURES.get(relPath);
  for (const rule of SECRET_RULES) {
    rule.regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = rule.regex.exec(text)) !== null) {
      const matched = match[0];
      if (allowedFixtures?.has(matched)) {
        continue;
      }
      failures.push(`Accidental secret pattern (${rule.label}) found in ${relPath}`);
      break;
    }
  }
}

function formatBytes(bytes: number): string {
  return `${bytes.toLocaleString("en-US")} B`;
}

function printCompressionTable(rows: readonly SizeRow[]): void {
  const headers = ["Asset / Budget", "Raw", "Gzip", "Brotli", "Budget", "Status"] as const;
  const data = rows.map((row) => [
    row.label,
    formatBytes(row.raw),
    formatBytes(row.gzip),
    formatBytes(row.brotli),
    row.budgetLabel,
    row.passed ? "PASS" : "FAIL",
  ]);

  const widths = headers.map((header, col) =>
    Math.max(header.length, ...data.map((r) => (r[col] ?? "").length)),
  );

  const line = (cols: readonly string[]): string =>
    cols
      .map((cell, idx) => {
        const width = widths[idx] ?? cell.length;
        return idx === 0 || idx === 5 ? cell.padEnd(width) : cell.padStart(width);
      })
      .join(" | ");

  const divider = widths.map((w) => "-".repeat(w)).join("-+-");

  console.log("\nCompression & Size Budget Report:");
  console.log(line(headers));
  console.log(divider);
  for (const row of data) {
    console.log(line(row));
  }
  console.log("");
}

function run(): void {
  const failures: string[] = [];

  // 1. Source & documentation scan (em-dash + secrets).
  const sourceFiles: string[] = [];
  for (const dir of SOURCE_SCAN_DIRS) {
    sourceFiles.push(...collectFiles(path.join(ROOT, dir)));
  }
  for (const rootFile of ROOT_FILES) {
    const full = path.join(ROOT, rootFile);
    if (existsSync(full) && statSync(full).isFile()) {
      sourceFiles.push(full);
    }
  }

  for (const file of sourceFiles) {
    if (!isTextFile(file)) continue;
    const rel = path.relative(ROOT, file).split(path.sep).join("/");
    const text = readFileSync(file, "utf8");
    scanTextContent(rel, text, failures);
  }

  // 2. dist/ artifact presence, content hygiene, runtime leak check, and compression budgets.
  if (!existsSync(DIST) || !statSync(DIST).isDirectory()) {
    failures.push(`dist/ directory not found at ${DIST}. Run \`bun run build\` first.`);
  } else {
    for (const required of REQUIRED_DIST_FILES) {
      if (!existsSync(path.join(DIST, required))) {
        failures.push(`Missing required dist artifact: ${required}`);
      }
    }

    const distFiles = collectFiles(DIST);
    for (const file of distFiles) {
      if (!isTextFile(file)) continue;
      const rel = path.relative(ROOT, file).split(path.sep).join("/");
      const relFromDist = path.relative(DIST, file).split(path.sep).join("/");
      const text = readFileSync(file, "utf8");
      // Third-party vendor bundle (pixi.js) is still audited for secrets/runtime leaks,
      // while authored source/HTML/CSS/JS bundles enforce strict zero U+2014 em-dash.
      const isThirdPartyVendor = /^assets\/pixi-vendor-.*\.js$/.test(relFromDist);
      scanTextContent(rel, text, failures, !isThirdPartyVendor);
    }

    // Check dist/assets/*.js for node: / bun: specifier leaks.
    const assetsDir = path.join(DIST, "assets");
    const assetJsFiles = collectFiles(assetsDir).filter((f) => f.endsWith(".js"));
    for (const jsFile of assetJsFiles) {
      const rel = path.relative(ROOT, jsFile).split(path.sep).join("/");
      const content = readFileSync(jsFile, "utf8");
      RUNTIME_SPECIFIER_LEAK.lastIndex = 0;
      const leak = RUNTIME_SPECIFIER_LEAK.exec(content);
      if (leak) {
        failures.push(`Runtime specifier leak (${leak[0]}) found in ${rel}`);
      }
    }

    // Real Brotli/Gzip size budget checks against SiteConfig.BUDGETS.
    const mainJsFiles = assetJsFiles.filter((f) => /^main-.*\.js$/.test(path.basename(f)));
    const cssFiles = collectFiles(assetsDir).filter((f) => f.endsWith(".css"));
    const fontFiles = collectFiles(path.join(DIST, "fonts"));
    const indexHtmlPath = path.join(DIST, "index.html");

    const mainJsSizes = sumCompressedFiles(mainJsFiles);
    const cssSizes = sumCompressedFiles(cssFiles);
    const fontSizes = sumCompressedFiles(fontFiles);
    const indexSizes = existsSync(indexHtmlPath)
      ? compressSizes(readFileSync(indexHtmlPath))
      : { raw: 0, gzip: 0, brotli: 0 };

    const rows: SizeRow[] = [
      {
        label:
          mainJsFiles.length > 0
            ? `Initial JS (${mainJsFiles.map((f) => path.basename(f)).join(", ")})`
            : "Initial JS (main-*.js)",
        raw: mainJsSizes.raw,
        gzip: mainJsSizes.gzip,
        brotli: mainJsSizes.brotli,
        budgetLabel: `<= ${formatBytes(SiteConfig.BUDGETS.maxInitialJsBrotliBytes)} br`,
        passed: mainJsSizes.brotli <= SiteConfig.BUDGETS.maxInitialJsBrotliBytes,
      },
      {
        label: `Initial CSS (${cssFiles.length} file${cssFiles.length === 1 ? "" : "s"})`,
        raw: cssSizes.raw,
        gzip: cssSizes.gzip,
        brotli: cssSizes.brotli,
        budgetLabel: `<= ${formatBytes(SiteConfig.BUDGETS.maxInitialCssBrotliBytes)} br`,
        passed: cssSizes.brotli <= SiteConfig.BUDGETS.maxInitialCssBrotliBytes,
      },
      {
        label: `Fonts (${fontFiles.length} file${fontFiles.length === 1 ? "" : "s"})`,
        raw: fontSizes.raw,
        gzip: fontSizes.gzip,
        brotli: fontSizes.brotli,
        budgetLabel: `<= ${formatBytes(SiteConfig.BUDGETS.maxTotalFontsBytes)} raw`,
        passed: fontSizes.raw <= SiteConfig.BUDGETS.maxTotalFontsBytes,
      },
      {
        label: "index.html",
        raw: indexSizes.raw,
        gzip: indexSizes.gzip,
        brotli: indexSizes.brotli,
        budgetLabel: `<= ${formatBytes(SiteConfig.BUDGETS.maxHtmlBytes)} raw`,
        passed: indexSizes.raw <= SiteConfig.BUDGETS.maxHtmlBytes,
      },
    ];

    printCompressionTable(rows);

    if (mainJsFiles.length === 0) {
      failures.push("Expected at least one initial entry bundle matching dist/assets/main-*.js");
    }
    if (mainJsSizes.brotli > SiteConfig.BUDGETS.maxInitialJsBrotliBytes) {
      failures.push(
        `Initial JS Brotli size (${mainJsSizes.brotli} B) exceeds budget (${SiteConfig.BUDGETS.maxInitialJsBrotliBytes} B)`,
      );
    }
    if (cssSizes.brotli > SiteConfig.BUDGETS.maxInitialCssBrotliBytes) {
      failures.push(
        `Initial CSS Brotli size (${cssSizes.brotli} B) exceeds budget (${SiteConfig.BUDGETS.maxInitialCssBrotliBytes} B)`,
      );
    }
    if (fontSizes.raw > SiteConfig.BUDGETS.maxTotalFontsBytes) {
      failures.push(
        `Total fonts size (${fontSizes.raw} B) exceeds budget (${SiteConfig.BUDGETS.maxTotalFontsBytes} B)`,
      );
    }
    if (indexSizes.raw > SiteConfig.BUDGETS.maxHtmlBytes) {
      failures.push(
        `index.html size (${indexSizes.raw} B) exceeds budget (${SiteConfig.BUDGETS.maxHtmlBytes} B)`,
      );
    }
  }

  if (failures.length > 0) {
    console.error("Hygiene check failed:\n" + failures.map((f) => `  - ${f}`).join("\n"));
    process.exit(1);
  }

  console.log(
    "Hygiene check passed (zero em-dashes, zero secret leaks, zero runtime specifier leaks, all SEO/Cloudflare artifacts present, budgets green).",
  );
}

run();
