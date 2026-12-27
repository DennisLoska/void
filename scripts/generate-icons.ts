#!/usr/bin/env bun
/**
 * Deterministic brand icon generator for loska (dennisloska.com & loska.dev).
 *
 * Renders multi-size PNGs, multi-frame favicon.ico, and the dark/light visual
 * contact sheet from assets/brand/icon-master.svg using system rsvg-convert
 * and magick (zero extra npm/bun dependencies).
 *
 * Usage:
 *   bun scripts/generate-icons.ts
 */
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const DEFAULT_BRAND_DIR = join(ROOT, "assets", "brand");
const DEFAULT_MASTER_PNG = join(DEFAULT_BRAND_DIR, "icon-master.png");
const DEFAULT_MASTER_SVG = join(DEFAULT_BRAND_DIR, "icon-master.svg");
const DEFAULT_PREVIEW_PATH = join(ROOT, "artifacts", "loska-icon-preview.png");

const RSVG_CONVERT = "/usr/bin/rsvg-convert";
const MAGICK = "/usr/bin/magick";

export interface IcoFrame {
  readonly width: number;
  readonly height: number;
  readonly png: Buffer;
}

export interface GeneratedBrandAssetsReport {
  readonly outDir: string;
  readonly files: readonly string[];
  readonly previewPath?: string;
}

export interface GenerateBrandIconsOptions {
  readonly masterPngPath?: string;
  readonly masterSvgPath?: string;
  readonly previewPath?: string;
  readonly rasterize?: (srcPath: string, pngPath: string, size: number) => void;
}

/**
 * Encodes one or more PNG frames into a standards-compliant multi-frame ICO buffer
 * (6-byte ICONDIR + 16-byte ICONDIRENTRY per frame + embedded PNG payloads).
 */
export function buildIcoBuffer(frames: readonly IcoFrame[]): Buffer {
  if (frames.length === 0) {
    throw new Error("buildIcoBuffer requires at least one frame");
  }

  const headerSize = 6;
  const entrySize = 16;
  const directorySize = headerSize + entrySize * frames.length;
  const totalSize = directorySize + frames.reduce((sum, frame) => sum + frame.png.length, 0);
  const out = Buffer.alloc(totalSize);

  // ICONDIR header
  out.writeUInt16LE(0, 0); // reserved
  out.writeUInt16LE(1, 2); // image type: 1 = icon (.ICO)
  out.writeUInt16LE(frames.length, 4);

  let offset = directorySize;
  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    if (!frame) continue;
    const base = headerSize + i * entrySize;
    out.writeUInt8(frame.width >= 256 ? 0 : frame.width, base);
    out.writeUInt8(frame.height >= 256 ? 0 : frame.height, base + 1);
    out.writeUInt8(0, base + 2); // color palette count
    out.writeUInt8(0, base + 3); // reserved
    out.writeUInt16LE(1, base + 4); // color planes
    out.writeUInt16LE(32, base + 6); // bits per pixel
    out.writeUInt32LE(frame.png.length, base + 8);
    out.writeUInt32LE(offset, base + 12);
    frame.png.copy(out, offset);
    offset += frame.png.length;
  }

  return out;
}

function runChecked(cmd: string[], label: string): void {
  const result = Bun.spawnSync(cmd, { cwd: ROOT });
  if (result.exitCode !== 0) {
    const stderr = result.stderr.toString().trim();
    const stdout = result.stdout.toString().trim();
    throw new Error(`${label} failed (exit ${result.exitCode}): ${stderr || stdout}`);
  }
}

/**
 * Deterministically downscales a painterly master PNG (or rasterizes an SVG fallback)
 * to an optimized PNG using system /usr/bin/magick (stripping non-deterministic chunks).
 */
export function rasterizeMasterToPng(srcPath: string, pngPath: string, size: number): void {
  if (srcPath.toLowerCase().endsWith(".svg")) {
    rasterizeSvgToPng(srcPath, pngPath, size);
    return;
  }

  const extra: string[] = size <= 32 ? ["-unsharp", "0x0.75+0.8+0.02"] : [];
  runChecked(
    [
      MAGICK,
      srcPath,
      "-filter",
      "Lanczos",
      "-resize",
      `${size}x${size}!`,
      ...extra,
      "-strip",
      "-define",
      "png:compression-level=9",
      "-define",
      "png:exclude-chunk=date,time",
      pngPath,
    ],
    `magick resize ${size}x${size}`,
  );
}

/**
 * Deterministically rasterizes an SVG to an optimized PNG using system
 * /usr/bin/rsvg-convert and /usr/bin/magick (stripping non-deterministic chunks).
 */
export function rasterizeSvgToPng(svgPath: string, pngPath: string, size: number): void {
  runChecked(
    [
      RSVG_CONVERT,
      "--width",
      String(size),
      "--height",
      String(size),
      "--format",
      "png",
      "--output",
      pngPath,
      svgPath,
    ],
    `rsvg-convert ${size}x${size}`,
  );

  // Optimize compression and strip volatile timestamps for deterministic output
  runChecked(
    [
      MAGICK,
      pngPath,
      "-strip",
      "-define",
      "png:compression-level=9",
      "-define",
      "png:exclude-chunk=date,time",
      pngPath,
    ],
    `magick optimize ${size}x${size}`,
  );
}

/**
 * Generates an upscaled nearest-neighbor PNG data URI so small icon pixels
 * stay razor-sharp on the inspection contact sheet.
 */
function buildPixelatedZoomDataUri(srcPngPath: string, outWidth: number, outHeight: number): string {
  const tmpPng = `${srcPngPath}.zoom-${outWidth}x${outHeight}.tmp.png`;
  try {
    runChecked(
      [
        MAGICK,
        srcPngPath,
        "-filter",
        "point",
        "-resize",
        `${outWidth}x${outHeight}!`,
        "-strip",
        tmpPng,
      ],
      `magick zoom ${outWidth}x${outHeight}`,
    );
    return `data:image/png;base64,${readFileSync(tmpPng).toString("base64")}`;
  } finally {
    try {
      unlinkSync(tmpPng);
    } catch {
      // already removed
    }
  }
}

/**
 * Renders the side-by-side Dark Surface vs Light Surface inspection contact sheet
 * (docs/media/loska-icon-preview.png).
 */
export function buildPreviewSheet(brandDir: string, outPath: string): void {
  mkdirSync(dirname(outPath), { recursive: true });

  const b64 = (name: string): string => readFileSync(join(brandDir, name)).toString("base64");
  const img512 = `data:image/png;base64,${b64("icon-512.png")}`;
  const img192 = `data:image/png;base64,${b64("icon-192.png")}`;
  const img32 = `data:image/png;base64,${b64("favicon-32x32.png")}`;
  const img16 = `data:image/png;base64,${b64("favicon-16x16.png")}`;
  const img32Zoom3x = buildPixelatedZoomDataUri(join(brandDir, "favicon-32x32.png"), 96, 96);
  const img16Zoom4x = buildPixelatedZoomDataUri(join(brandDir, "favicon-16x16.png"), 64, 64);

  const panel = (
    x: number,
    bg: string,
    fg: string,
    sub: string,
    cardBg: string,
    border: string,
    label: string,
  ): string => `
  <g transform="translate(${x}, 0)">
    <rect width="600" height="620" fill="${bg}"/>
    <text x="36" y="42" fill="${fg}" font-family="sans-serif" font-size="16" font-weight="600" letter-spacing="1.2">${label}</text>
    <text x="36" y="64" fill="${sub}" font-family="monospace" font-size="12">LOSKA NARROW GATE ICON SUITE</text>

    <!-- 512px master shown at 320px -->
    <image href="${img512}" x="36" y="88" width="320" height="320"/>
    <text x="36" y="428" fill="${sub}" font-family="monospace" font-size="12">icon-512.png (512x512 master)</text>

    <!-- 128px display preview -->
    <image href="${img192}" x="396" y="88" width="128" height="128"/>
    <text x="396" y="236" fill="${sub}" font-family="monospace" font-size="12">128px display</text>

    <!-- 32px actual + 3x pixel-crisp zoom -->
    <image href="${img32}" x="396" y="264" width="32" height="32"/>
    <image href="${img32Zoom3x}" x="444" y="264" width="96" height="96"/>
    <text x="396" y="380" fill="${sub}" font-family="monospace" font-size="12">32px (1x / 3x)</text>

    <!-- 16px actual + 4x pixel-crisp zoom -->
    <image href="${img16}" x="396" y="408" width="16" height="16"/>
    <image href="${img16Zoom4x}" x="444" y="408" width="64" height="64"/>
    <text x="396" y="492" fill="${sub}" font-family="monospace" font-size="12">16px (1x / 4x)</text>

    <!-- Mock T3 Code sidebar row (28px) -->
    <rect x="36" y="458" width="320" height="52" rx="10" fill="${cardBg}" stroke="${border}" stroke-width="1"/>
    <image href="${img32}" x="50" y="470" width="28" height="28"/>
    <text x="90" y="489" fill="${fg}" font-family="sans-serif" font-size="15" font-weight="500">loska</text>
    <text x="148" y="489" fill="${sub}" font-family="monospace" font-size="12">T3 sidebar row (28px)</text>

    <!-- Mock browser tab (16px) -->
    <rect x="36" y="526" width="320" height="44" rx="8" fill="${cardBg}" stroke="${border}" stroke-width="1"/>
    <image href="${img16}" x="52" y="540" width="16" height="16"/>
    <text x="78" y="553" fill="${fg}" font-family="sans-serif" font-size="13">Dennis Loska</text>
    <text x="36" y="592" fill="${sub}" font-family="monospace" font-size="11">browser tab favicon (16px)</text>
  </g>`;

  const sheetSvg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 620" width="1200" height="620">`,
    panel(
      0,
      "#0d0f14",
      "#f2efe9",
      "#8d92a3",
      "#161923",
      "#272c3a",
      "DARK SURFACE (T3 CODE / DARK TAB)",
    ),
    panel(
      600,
      "#f3f4f7",
      "#151821",
      "#5c6273",
      "#ffffff",
      "#d8dce5",
      "LIGHT SURFACE (LIGHT TAB / DOCS)",
    ),
    `  <line x1="600" y1="0" x2="600" y2="620" stroke="#3c4254" stroke-width="1"/>`,
    `</svg>`,
  ].join("\n");

  const tmpSvg = `${outPath}.tmp.svg`;
  writeFileSync(tmpSvg, sheetSvg, "utf8");
  try {
    runChecked(
      [
        RSVG_CONVERT,
        "--width",
        "1200",
        "--height",
        "620",
        "--format",
        "png",
        "--output",
        outPath,
        tmpSvg,
      ],
      "rsvg-convert preview sheet",
    );
    runChecked(
      [
        MAGICK,
        outPath,
        "-strip",
        "-define",
        "png:compression-level=9",
        "-define",
        "png:exclude-chunk=date,time",
        outPath,
      ],
      "magick optimize preview sheet",
    );
  } finally {
    try {
      unlinkSync(tmpSvg);
    } catch {
      // already removed
    }
  }
}

/**
 * Generates all raster PNG and ICO derivatives from assets/brand/icon-master.svg
 * and optionally builds the dark/light preview contact sheet.
 */
export function generateBrandIcons(
  outDir: string = DEFAULT_BRAND_DIR,
  opts: GenerateBrandIconsOptions = {},
): GeneratedBrandAssetsReport {
  mkdirSync(outDir, { recursive: true });
  const masterPngPath = opts.masterPngPath ?? join(outDir, "icon-master.png");
  const masterSvgPath = opts.masterSvgPath ?? join(outDir, "icon-master.svg");
  const masterSource = existsSync(masterPngPath) ? masterPngPath : masterSvgPath;
  const rasterize = opts.rasterize ?? rasterizeMasterToPng;

  const targets: readonly (readonly [string, number])[] = [
    ["icon-512.png", 512],
    ["icon-192.png", 192],
    ["apple-touch-icon.png", 180],
    ["icon-64.png", 64],
    ["favicon-32x32.png", 32],
    ["favicon-16x16.png", 16],
  ];

  for (const [filename, size] of targets) {
    rasterize(masterSource, join(outDir, filename), size);
  }

  // Keep favicon.png byte-identical to icon-512.png
  const png512 = readFileSync(join(outDir, "icon-512.png"));
  writeFileSync(join(outDir, "favicon.png"), png512);

  // Build multi-frame favicon.ico containing 16x16 and 32x32 PNG frames
  const png16 = readFileSync(join(outDir, "favicon-16x16.png"));
  const png32 = readFileSync(join(outDir, "favicon-32x32.png"));
  const icoBuffer = buildIcoBuffer([
    { width: 16, height: 16, png: png16 },
    { width: 32, height: 32, png: png32 },
  ]);
  writeFileSync(join(outDir, "favicon.ico"), icoBuffer);

  if (opts.previewPath) {
    buildPreviewSheet(outDir, opts.previewPath);
  }

  return {
    outDir,
    files: [
      "icon-512.png",
      "favicon.png",
      "icon-192.png",
      "apple-touch-icon.png",
      "icon-64.png",
      "favicon-32x32.png",
      "favicon-16x16.png",
      "favicon.ico",
    ],
    previewPath: opts.previewPath,
  };
}

if (import.meta.main) {
  const includePreview = process.argv.includes("--preview");
  const report = generateBrandIcons(DEFAULT_BRAND_DIR, {
    masterPngPath: DEFAULT_MASTER_PNG,
    masterSvgPath: DEFAULT_MASTER_SVG,
    ...(includePreview ? { previewPath: DEFAULT_PREVIEW_PATH } : {}),
  });
  console.log(`Generated ${report.files.length} brand icon assets in ${report.outDir}:`);
  for (const file of report.files) {
    console.log(`  - assets/brand/${file}`);
  }
  if (report.previewPath) {
    console.log(`Generated contact sheet: ${report.previewPath}`);
  }
}
