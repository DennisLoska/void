import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { CuriositiesData } from "../../data/curiosities.data";
import { WhispersData } from "../../data/whispers.data";
import { Ascent } from "../../src/domain/Ascent";
import { Atmosphere } from "../../src/domain/Atmosphere";
import { CuriosityDrawer } from "../../src/ui/CuriosityDrawer";
import { LadderGame } from "../../src/ui/LadderGame";
import { Navigation } from "../../src/ui/Navigation";
import { ThemeController } from "../../src/ui/ThemeController";
import { WhisperSecrets } from "../../src/ui/WhisperSecrets";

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

  test("j/k Vim scroll bindings respect prefers-reduced-motion", () => {
    let reduced = false;
    const scrollCalls: Array<{ top?: number; behavior?: ScrollBehavior }> = [];
    const docListeners = new Map<string, (e: unknown) => void>();

    const fakeWin = {
      scrollY: 0,
      innerHeight: 900,
      matchMedia: () => ({ matches: reduced }),
      scrollBy: (opts: { top?: number; behavior?: ScrollBehavior }) => {
        scrollCalls.push(opts);
      },
      requestAnimationFrame: () => 1,
      cancelAnimationFrame: () => {},
      setInterval: () => 1,
      clearInterval: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    const fakeDoc = {
      defaultView: fakeWin,
      documentElement: { scrollHeight: 4000 },
      querySelector: () => null,
      addEventListener: (type: string, fn: (e: unknown) => void) => docListeners.set(type, fn),
      removeEventListener: (type: string) => docListeners.delete(type),
    } as unknown as Document;

    const ctrl = Navigation.mount({ root: fakeDoc });
    const onKey = docListeners.get("keydown");
    expect(onKey).toBeDefined();

    onKey?.({ key: "j", altKey: false, ctrlKey: false, metaKey: false, target: null });
    expect(scrollCalls[0]).toEqual({ top: 180, behavior: "smooth" });

    reduced = true;
    onKey?.({ key: "k", altKey: false, ctrlKey: false, metaKey: false, target: null });
    expect(scrollCalls[1]).toEqual({ top: -180, behavior: "auto" });

    ctrl.dispose();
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

describe("WhispersData hidden painting charms", () => {
  test("defines valid em-dash-free secret charms resolvable by id", () => {
    expect(WhispersData.WHISPERS.length).toBeGreaterThanOrEqual(6);
    for (const item of WhispersData.WHISPERS) {
      expect(item.sticker.startsWith("/stickers/")).toBe(true);
      expect(item.body.includes("\u2014")).toBe(false);
      expect(WhispersData.findById(item.id)?.caption).toBe(item.caption);
    }
    expect(WhispersData.findById("nonexistent")).toBeUndefined();
  });

  test("WhisperSecrets.mount opens before live-region text mutation and restores focus before hiding", () => {
    const events: string[] = [];
    const attrs = new Map<string, string>([
      ["aria-hidden", "true"],
      ["inert", ""],
    ]);
    const classSet = new Set<string>();
    const triggerListeners = new Map<string, () => void>();
    const closeListeners = new Map<string, () => void>();
    const docListeners = new Map<string, (e: unknown) => void>();

    const triggerBtn = {
      dataset: { whisperId: "portal-bunny" },
      classList: {
        contains: (c: string) => classSet.has(c),
        toggle: (c: string, force?: boolean) => {
          if (force) classSet.add(c);
          else classSet.delete(c);
        },
      },
      setAttribute: (k: string, v: string) => {
        events.push(`trigger:${k}=${v}`);
      },
      focus: () => {
        events.push("focus:trigger");
        fakeDoc.activeElement = triggerBtn;
      },
      addEventListener: (t: string, fn: () => void) => triggerListeners.set(t, fn),
      removeEventListener: (t: string) => triggerListeners.delete(t),
    };

    const closeBtn = {
      tabIndex: -1,
      addEventListener: (t: string, fn: () => void) => closeListeners.set(t, fn),
      removeEventListener: (t: string) => closeListeners.delete(t),
    };

    const bodyEl = {
      _text: "",
      set textContent(v: string) {
        this._text = v;
        events.push(`body:set:${attrs.get("aria-hidden")}`);
      },
      get textContent() {
        return this._text;
      },
    };

    const drawer = {
      dataset: { open: "false" },
      setAttribute: (k: string, v: string) => {
        attrs.set(k, v);
        events.push(`drawer:set:${k}=${v}`);
      },
      removeAttribute: (k: string) => {
        attrs.delete(k);
        events.push(`drawer:rm:${k}`);
      },
      contains: (node: unknown) => node === closeBtn,
    };

    const fakeDoc: {
      activeElement: unknown;
      querySelectorAll: (sel: string) => unknown[];
      querySelector: (sel: string) => unknown;
      addEventListener: (t: string, fn: (e: unknown) => void) => void;
      removeEventListener: (t: string) => void;
    } = {
      activeElement: triggerBtn,
      querySelectorAll: (sel: string) => (sel === "[data-whisper-id]" ? [triggerBtn] : []),
      querySelector: (sel: string) => {
        if (sel === "[data-whisper-drawer]") return drawer;
        if (sel === "[data-whisper-body]") return bodyEl;
        if (sel === '[data-action="close-whisper"]') return closeBtn;
        return null;
      },
      addEventListener: (t: string, fn: (e: unknown) => void) => docListeners.set(t, fn),
      removeEventListener: (t: string) => docListeners.delete(t),
    };

    const ctrl = WhisperSecrets.mount({ root: fakeDoc as unknown as Document });

    // Open via trigger click: drawer must unhide BEFORE body text mutates
    triggerListeners.get("click")?.();
    expect(ctrl.activeId()).toBe("portal-bunny");
    expect(closeBtn.tabIndex).toBe(0);
    expect(attrs.has("inert")).toBe(false);
    expect(attrs.get("aria-hidden")).toBe("false");
    expect(events.indexOf("drawer:set:aria-hidden=false")).toBeLessThan(
      events.indexOf("body:set:false"),
    );

    // Simulate focus moved onto closeBtn, then click closeBtn: focus MUST leave BEFORE aria-hidden="true"
    events.length = 0;
    fakeDoc.activeElement = closeBtn;
    closeListeners.get("click")?.();
    expect(ctrl.activeId()).toBeNull();
    expect(closeBtn.tabIndex).toBe(-1);
    expect(attrs.get("aria-hidden")).toBe("true");
    expect(attrs.has("inert")).toBe(true);
    expect(events.indexOf("focus:trigger")).toBeLessThan(events.indexOf("drawer:set:aria-hidden=true"));

    // Escape closes cleanly and restores focus before hiding
    triggerListeners.get("click")?.();
    events.length = 0;
    fakeDoc.activeElement = closeBtn;
    docListeners.get("keydown")?.({ key: "Escape" });
    expect(ctrl.activeId()).toBeNull();
    expect(events.indexOf("focus:trigger")).toBeLessThan(events.indexOf("drawer:set:aria-hidden=true"));

    ctrl.dispose();
  });
});

describe("Accessibility & design token contrast invariants", () => {
  test("body and secondary ink achieve strictly >= 7:1 contrast in all theme/lens combinations", () => {
    const palettes = [
      { name: "night", bg: "#0c0e24", surface: "#111530", ink: "#f8f4ff", secondary: "#d8d3ec" },
      { name: "parchment", bg: "#f3eff9", surface: "#faf7ff", ink: "#17122b", secondary: "#383056" },
      { name: "night+dreamcore", bg: "#0f083b", surface: "#160f4a", ink: "#faf5ff", secondary: "#ded6f7" },
      { name: "parchment+dreamcore", bg: "#f9eaf2", surface: "#fff7fc", ink: "#1a1033", secondary: "#3c2b5c" },
      { name: "torn-paper", bg: "#f6f1e8", surface: "#fffdf9", ink: "#1a162b", secondary: "#3f3857" },
    ];

    for (const p of palettes) {
      expect(contrastRatio(p.ink, p.bg)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(p.ink, p.surface)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(p.secondary, p.bg)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(p.secondary, p.surface)).toBeGreaterThanOrEqual(7);
    }
  });

  test("tokens.css declares all 5 self-hosted expressive WOFF2 fonts with font-display: swap", () => {
    const tokensCss = readFileSync(path.join(ROOT, "assets/styles/tokens.css"), "utf8");
    expect(tokensCss).toContain("/fonts/gaegu-normal-latin.woff2");
    expect(tokensCss).toContain("/fonts/cormorant-garamond-normal-latin.woff2");
    expect(tokensCss).toContain("/fonts/cormorant-garamond-italic-latin.woff2");
    expect(tokensCss).toContain("/fonts/silkscreen-normal-latin.woff2");
    expect(tokensCss).toContain("/fonts/space-mono-normal-latin.woff2");
    expect(tokensCss.match(/font-display:\s*swap/g)?.length).toBe(5);
  });
});
