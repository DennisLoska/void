import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { CuriositiesData } from "../../data/curiosities.data";
import { Ascent } from "../../src/domain/Ascent";
import { Atmosphere } from "../../src/domain/Atmosphere";
import { CuriosityDrawer } from "../../src/ui/CuriosityDrawer";
import { LadderGame } from "../../src/ui/LadderGame";
import { Navigation } from "../../src/ui/Navigation";
import { ThemeController } from "../../src/ui/ThemeController";

const ROOT = path.resolve(import.meta.dirname, "../..");

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const value = Number.parseInt(clean, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("Navigation helpers", () => {
  test("formats Berlin clock in 24-hour HH:MM across CET and CEST", () => {
    const winterUtc = new Date("2026-01-15T21:22:00Z"); // UTC+1 -> 22:22
    const summerUtc = new Date("2026-07-15T20:22:00Z"); // UTC+2 -> 22:22
    expect(Navigation.formatBerlinTime(winterUtc)).toBe("22:22");
    expect(Navigation.formatBerlinTime(summerUtc)).toBe("22:22");
    expect(Navigation.formatBerlinTime()).toMatch(/^\d{2}:\d{2}$/);
  });

  test("computes bounded scroll ratios safely", () => {
    expect(Navigation.computeScrollRatio(0, 2000, 1000)).toBe(0);
    expect(Navigation.computeScrollRatio(500, 2000, 1000)).toBe(0.5);
    expect(Navigation.computeScrollRatio(1500, 2000, 1000)).toBe(1);
    expect(Navigation.computeScrollRatio(-40, 2000, 1000)).toBe(0);
    expect(Navigation.computeScrollRatio(200, 800, 1000)).toBe(0);
  });
});

describe("ThemeController helpers", () => {
  test("detects editable targets so keyboard shortcut r does not hijack inputs", () => {
    expect(ThemeController.isEditableTarget(null)).toBe(false);
    expect(ThemeController.isEditableTarget({ tagName: "BODY" } as unknown as EventTarget)).toBe(false);
    expect(ThemeController.isEditableTarget({ tagName: "BUTTON" } as unknown as EventTarget)).toBe(false);
    expect(ThemeController.isEditableTarget({ tagName: "INPUT" } as unknown as EventTarget)).toBe(true);
    expect(ThemeController.isEditableTarget({ tagName: "TEXTAREA" } as unknown as EventTarget)).toBe(true);
    expect(ThemeController.isEditableTarget({ tagName: "SELECT" } as unknown as EventTarget)).toBe(true);
    expect(
      ThemeController.isEditableTarget({ tagName: "DIV", isContentEditable: true } as unknown as EventTarget),
    ).toBe(true);
  });

  test("resolves accessible theme and lens button copy", () => {
    const night = ThemeController.resolveThemeCopy("night");
    expect(night.label).toBe("Night");
    expect(night.pressed).toBe(false);
    expect(night.ariaLabel.toLowerCase()).toContain("parchment");

    const parchment = ThemeController.resolveThemeCopy("parchment");
    expect(parchment.label).toBe("Parchment");
    expect(parchment.pressed).toBe(true);
    expect(parchment.ariaLabel.toLowerCase()).toContain("night");

    const chiaroscuro = ThemeController.resolveLensCopy("chiaroscuro");
    expect(chiaroscuro.pressed).toBe(false);
    expect(chiaroscuro.ariaLabel).toBe("Toggle dreamcore lens");

    const dreamcore = ThemeController.resolveLensCopy("dreamcore");
    expect(dreamcore.pressed).toBe(true);
    expect(Atmosphere.toggleLens("chiaroscuro")).toBe("dreamcore");
  });
});

describe("CuriosityDrawer helpers", () => {
  test("validates categories and matches curiosity filters accurately", () => {
    for (const cat of CuriositiesData.CATEGORIES) {
      expect(CuriosityDrawer.isCategory(cat.id)).toBe(true);
    }
    expect(CuriosityDrawer.isCategory("unknown")).toBe(false);
    expect(CuriosityDrawer.isCategory(undefined)).toBe(false);

    expect(CuriosityDrawer.matchesFilter("books", "all")).toBe(true);
    expect(CuriosityDrawer.matchesFilter("books", "books")).toBe(true);
    expect(CuriosityDrawer.matchesFilter("aesthetics", "books")).toBe(false);
  });
});

describe("LadderGame helpers", () => {
  test("formats status lines and readout messages across start, snake, ladder, deep, and summit", () => {
    const start = Ascent.createInitialState();
    expect(LadderGame.formatStatusLine(start)).toContain("00");
    expect(LadderGame.formatReadoutMessage(start)).toBe(start.currentTile.message);

    // Shore (3) + 2 -> index 5 (Snake of Complexity -> slides back to Shore 3)
    const snake = Ascent.step(start, 2);
    expect(LadderGame.formatStatusLine(snake)).toContain("+02 -> 00");
    expect(LadderGame.formatStatusLine(snake)).toContain("SNAKE OF COMPLEXITY");
    expect(LadderGame.formatReadoutMessage(snake)).toBe(snake.landedTile.message);

    // Shore (3) + 3 -> index 6 (Jacob's Ladder -> climbs to +05 Threshold 8)
    const ladder = Ascent.step(snake, 3);
    expect(LadderGame.formatStatusLine(ladder)).toContain("+03 -> +05");
    expect(LadderGame.formatStatusLine(ladder)).toContain("JACOB'S LADDER");
    expect(LadderGame.formatReadoutMessage(ladder)).toBe(ladder.landedTile.message);

    // Threshold (8) + 1 -> index 9 (The Summit)
    const summit = Ascent.step(ladder, 1);
    expect(LadderGame.formatStatusLine(summit)).toContain("+06");
    expect(LadderGame.formatStatusLine(summit)).toContain("COMPLETE");

    // Descend into deep
    const deep = Ascent.descendIntoDeep(start);
    expect(LadderGame.formatStatusLine(deep)).toContain("-03");
    expect(LadderGame.formatStatusLine(deep)).toContain("DESCENT");
  });
});

describe("Accessibility & design token contrast invariants", () => {
  test("body and secondary ink achieve strictly >= 7:1 contrast in all theme/lens combinations", () => {
    const palettes = [
      { name: "night", bg: "#090d16", surface: "#0f1623", ink: "#f4ede0", secondary: "#c8c0b2" },
      { name: "parchment", bg: "#faf6ee", surface: "#f2ebdd", ink: "#142225", secondary: "#3c4b4e" },
      { name: "night+dreamcore", bg: "#0d0a3d", surface: "#131144", ink: "#f7f2ff", secondary: "#d5cef0" },
      { name: "parchment+dreamcore", bg: "#f4effa", surface: "#eae2f5", ink: "#161238", secondary: "#37305e" },
    ];

    for (const p of palettes) {
      expect(contrastRatio(p.ink, p.bg)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(p.ink, p.surface)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(p.secondary, p.bg)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(p.secondary, p.surface)).toBeGreaterThanOrEqual(7);
    }
  });

  test("tokens.css declares all 4 self-hosted WOFF2 fonts with font-display: swap", () => {
    const tokensCss = readFileSync(path.join(ROOT, "assets/styles/tokens.css"), "utf8");
    expect(tokensCss).toContain("/fonts/cormorant-garamond-normal-latin.woff2");
    expect(tokensCss).toContain("/fonts/cormorant-garamond-italic-latin.woff2");
    expect(tokensCss).toContain("/fonts/plus-jakarta-sans-latin.woff2");
    expect(tokensCss).toContain("/fonts/space-mono-normal-latin.woff2");
    expect(tokensCss.match(/font-display:\s*swap/g)?.length).toBe(4);
  });
});
