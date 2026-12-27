import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { buildIcoBuffer } from "../../scripts/generate-icons";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const BRAND_DIR = path.join(ROOT, "assets", "brand");
const PREVIEW_PATH = path.join(ROOT, "docs", "media", "loska-icon-preview.png");

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ICO_HEADER_PREFIX = Buffer.from([0x00, 0x00, 0x01, 0x00]);

interface PngDimensions {
  readonly width: number;
  readonly height: number;
}

/**
 * Validates the 8-byte PNG signature and parses width/height from the leading IHDR chunk.
 */
function parsePngIhdr(buf: Buffer): PngDimensions {
  expect(buf.length).toBeGreaterThanOrEqual(24);
  expect(buf.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
  expect(buf.subarray(12, 16).toString("ascii")).toBe("IHDR");
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

describe("buildIcoBuffer", () => {
  test("encodes a valid multi-frame ICO header, directory entries, and embedded PNG payloads", () => {
    const png16 = readFileSync(path.join(BRAND_DIR, "favicon-16x16.png"));
    const png32 = readFileSync(path.join(BRAND_DIR, "favicon-32x32.png"));
    const ico = buildIcoBuffer([
      { width: 16, height: 16, png: png16 },
      { width: 32, height: 32, png: png32 },
    ]);

    // ICONDIR: 00 00 01 00 + 2-byte little-endian count
    expect(ico.subarray(0, 4).equals(ICO_HEADER_PREFIX)).toBe(true);
    expect(ico.readUInt16LE(4)).toBe(2);

    // Entry 0: 16x16 PNG
    expect(ico.readUInt8(6)).toBe(16);
    expect(ico.readUInt8(7)).toBe(16);
    expect(ico.readUInt16LE(10)).toBe(1);
    expect(ico.readUInt16LE(12)).toBe(32);
    const size0 = ico.readUInt32LE(14);
    const offset0 = ico.readUInt32LE(18);
    expect(size0).toBe(png16.length);
    expect(offset0).toBe(6 + 16 * 2);
    expect(ico.subarray(offset0, offset0 + 8).equals(PNG_MAGIC)).toBe(true);

    // Entry 1: 32x32 PNG
    expect(ico.readUInt8(22)).toBe(32);
    expect(ico.readUInt8(23)).toBe(32);
    const size1 = ico.readUInt32LE(30);
    const offset1 = ico.readUInt32LE(34);
    expect(size1).toBe(png32.length);
    expect(offset1).toBe(offset0 + size0);
    expect(ico.subarray(offset1, offset1 + 8).equals(PNG_MAGIC)).toBe(true);
  });

  test("encodes 256px+ frame dimensions as 0 per ICO specification and rejects empty frames", () => {
    const stubPng = Buffer.concat([PNG_MAGIC, Buffer.alloc(16)]);
    const ico = buildIcoBuffer([{ width: 256, height: 256, png: stubPng }]);
    expect(ico.readUInt8(6)).toBe(0);
    expect(ico.readUInt8(7)).toBe(0);

    expect(() => buildIcoBuffer([])).toThrow("requires at least one frame");
  });
});

describe("Generated brand icon assets", () => {
  const expectedPngs: readonly (readonly [string, number, number])[] = [
    ["icon-512.png", 512, 512],
    ["favicon.png", 512, 512],
    ["icon-192.png", 192, 192],
    ["apple-touch-icon.png", 180, 180],
    ["favicon-32x32.png", 32, 32],
    ["favicon-16x16.png", 16, 16],
  ];

  test("all 6 PNG assets exist, are non-empty, and match exact PNG IHDR dimensions", () => {
    for (const [filename, expectedWidth, expectedHeight] of expectedPngs) {
      const fullPath = path.join(BRAND_DIR, filename);
      expect(existsSync(fullPath)).toBe(true);
      const data = readFileSync(fullPath);
      expect(data.length).toBeGreaterThan(0);
      const dims = parsePngIhdr(data);
      expect(dims.width).toBe(expectedWidth);
      expect(dims.height).toBe(expectedHeight);
    }
  });

  test("icon-512.png and favicon.png are byte-identical", () => {
    const icon512 = readFileSync(path.join(BRAND_DIR, "icon-512.png"));
    const faviconPng = readFileSync(path.join(BRAND_DIR, "favicon.png"));
    expect(icon512.equals(faviconPng)).toBe(true);
  });

  test("favicon.ico exists, has a valid 2-frame ICO header, and embeds 16x16 and 32x32 PNGs", () => {
    const icoPath = path.join(BRAND_DIR, "favicon.ico");
    expect(existsSync(icoPath)).toBe(true);
    const ico = readFileSync(icoPath);
    expect(ico.length).toBeGreaterThan(38);
    expect(ico.subarray(0, 4).equals(ICO_HEADER_PREFIX)).toBe(true);
    expect(ico.readUInt16LE(4)).toBe(2);

    const frameDims: Array<{ width: number; height: number }> = [];
    for (let i = 0; i < 2; i += 1) {
      const base = 6 + i * 16;
      const width = ico.readUInt8(base) || 256;
      const height = ico.readUInt8(base + 1) || 256;
      const size = ico.readUInt32LE(base + 8);
      const offset = ico.readUInt32LE(base + 12);
      const payload = ico.subarray(offset, offset + size);
      const parsed = parsePngIhdr(payload);
      expect(parsed.width).toBe(width);
      expect(parsed.height).toBe(height);
      frameDims.push(parsed);
    }

    expect(frameDims).toEqual([
      { width: 16, height: 16 },
      { width: 32, height: 32 },
    ]);
  });

  test("master vector SVGs are valid, text-free, and free of em-dashes", () => {
    for (const svgName of ["icon-master.svg", "logo-mark.svg"]) {
      const svgPath = path.join(BRAND_DIR, svgName);
      expect(existsSync(svgPath)).toBe(true);
      const svg = readFileSync(svgPath, "utf8");
      expect(svg).toContain('viewBox="0 0 512 512"');
      expect(svg.toLowerCase()).not.toContain("<text");
      expect(svg.includes("\u2014")).toBe(false);
    }
  });

  test("dark/light inspection contact sheet exists and is a valid 1200x620 PNG", () => {
    expect(existsSync(PREVIEW_PATH)).toBe(true);
    const preview = readFileSync(PREVIEW_PATH);
    expect(preview.length).toBeGreaterThan(0);
    const dims = parsePngIhdr(preview);
    expect(dims.width).toBe(1200);
    expect(dims.height).toBe(620);
  });
});
