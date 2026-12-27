import { beforeEach, describe, expect, test } from "bun:test";
import { CloudflareConfig } from "../../config/cloudflare.config";
import { SiteConfig } from "../../config/site.config";
import { CuriositiesData } from "../../data/curiosities.data";
import { LadderData } from "../../data/ladder.data";
import { ProfileData } from "../../data/profile.data";
import { WorldsData } from "../../data/worlds.data";
import { Config } from "../../src/core/Config";
import { Logger } from "../../src/core/Logger";
import { Store } from "../../src/core/Store";
import { Telemetry } from "../../src/core/Telemetry";
import { Ascent } from "../../src/domain/Ascent";
import { Atmosphere } from "../../src/domain/Atmosphere";
import { Seo } from "../../src/domain/Seo";

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe("SiteConfig and CloudflareConfig", () => {
  test("supports both dennisloska.com and loska.dev domains", () => {
    expect(SiteConfig.DOMAINS.primary).toBe("dennisloska.com");
    expect(SiteConfig.DOMAINS.alternate).toContain("loska.dev");
    expect(SiteConfig.allOrigins()).toEqual(["https://dennisloska.com", "https://loska.dev"]);
  });

  test("normalizes origins safely and rejects invalid values", () => {
    expect(SiteConfig.normalizeOrigin("https://loska.dev///")).toBe("https://loska.dev");
    expect(SiteConfig.normalizeOrigin("javascript:alert(1)")).toBe("https://dennisloska.com");
    expect(SiteConfig.normalizeOrigin(undefined)).toBe("https://dennisloska.com");
  });

  test("builds Cloudflare Pages headers, redirects, and worker config", () => {
    const headers = CloudflareConfig.buildHeaders("sha256-abc123");
    expect(headers).toContain("Content-Security-Policy:");
    expect(headers).toContain("'sha256-abc123'");
    expect(headers).toContain("X-Content-Type-Options: nosniff");
    expect(headers).toContain("Cache-Control: public, max-age=31536000, immutable");

    const redirects = CloudflareConfig.buildRedirects();
    expect(redirects).toContain("https://www.dennisloska.com/* https://dennisloska.com/:splat 301!");
    expect(redirects).toContain("https://www.loska.dev/* https://loska.dev/:splat 301!");

    const worker = CloudflareConfig.buildWorkerConfig(true);
    expect(worker.domains).toEqual([
      "dennisloska.com",
      "www.dennisloska.com",
      "loska.dev",
      "www.loska.dev",
    ]);
    expect(worker.assets.notFoundHandling).toBe("404-page");
  });
});

describe("Core namespaces: Config, Logger, Store, Telemetry", () => {
  beforeEach(() => {
    Config.reset();
    Logger.clear();
    Logger.configure({ level: "debug", sink: null });
    Telemetry.reset();
  });

  test("Config parses log levels and freezes runtime snapshots", () => {
    expect(Config.parseLogLevel("WARN")).toBe("warn");
    expect(Config.parseLogLevel("invalid", "error")).toBe("error");
    const cfg = Config.configure({ canonicalOrigin: "https://loska.dev/", logLevel: "debug" });
    expect(cfg.canonicalOrigin).toBe("https://loska.dev");
    expect(Config.isDebug()).toBe(true);
    expect(Object.isFrozen(cfg)).toBe(true);
  });

  test("Logger filters by level, redacts secret shapes, and records bounded history", () => {
    const entries: Logger.LogEntry[] = [];
    Logger.configure({ level: "warn", sink: (entry) => entries.push(entry) });
    const scoped = Logger.scope("security");

    scoped.debug("ignored debug");
    scoped.info("ignored info");
    scoped.warn("token sk-secretvalue12345678 leaked", { apiKey: "top-secret", ok: "safe" });
    scoped.error("Bearer abcdefgh12345678");

    expect(entries).toHaveLength(2);
    expect(entries[0]?.message).toContain("[REDACTED]");
    expect(entries[0]?.message).not.toContain("sk-secretvalue");
    expect(entries[0]?.context?.apiKey).toBe("[REDACTED]");
    expect(entries[0]?.context?.ok).toBe("safe");
    expect(entries[1]?.message).toBe("[REDACTED]");
    expect(Logger.history()).toHaveLength(2);
  });

  test("Store hydrates, persists updates, and recovers from corrupted storage", () => {
    const storage = createMemoryStorage();
    Store.reset(storage);

    const observed: Store.ClientState[] = [];
    const unsubscribe = Store.subscribe((next) => observed.push(next));

    const updated = Store.update({ theme: "day", lens: "dreamcore", ladderIndex: 6 }, storage);
    expect(updated.theme).toBe("day");
    expect(updated.lens).toBe("dreamcore");
    expect(updated.ladderIndex).toBe(6);
    expect(observed).toHaveLength(1);

    Store.reset();
    const rehydrated = Store.hydrate(storage);
    expect(rehydrated.theme).toBe("day");
    expect(rehydrated.lens).toBe("dreamcore");
    expect(rehydrated.ladderIndex).toBe(6);

    storage.setItem("loska.state.v1", "{not-valid-json");
    const recovered = Store.hydrate(storage);
    expect(recovered.theme).toBe(SiteConfig.DEFAULT_THEME);
    unsubscribe();
  });

  test("Telemetry tracks stage stats without network calls", () => {
    Telemetry.recordStageStats({ loaded: true, fps: 59.94, avgFrameMs: 1.423, maxFrameMs: 3.812 });
    const snap = Telemetry.snapshot();
    expect(snap.stageLoaded).toBe(true);
    expect(snap.stageFps).toBe(59.9);
    expect(snap.stageFrameAvgMs).toBe(1.42);
    expect(snap.stageFrameMaxMs).toBe(3.81);
  });
});

describe("Domain namespaces: Seo, Ascent, Atmosphere", () => {
  test("Seo builds canonical tags, dual-domain JSON-LD, robots, sitemap, and llms.txt", () => {
    const head = Seo.buildHeadTags("https://dennisloska.com", {
      path: "/",
      title: SiteConfig.DEFAULT_TITLE,
      description: SiteConfig.DEFAULT_DESCRIPTION,
    });
    expect(head).toContain('<link rel="canonical" href="https://dennisloska.com/">');
    expect(head).toContain('application/ld+json');
    expect(head).toContain("https://loska.dev/");
    expect(head).toContain("https://github.com/DennisLoska");

    expect(Seo.buildRobotsTxt("https://dennisloska.com")).toContain(
      "Sitemap: https://dennisloska.com/sitemap.xml",
    );
    expect(Seo.buildSitemapXml("https://dennisloska.com", "2026-12-27")).toContain(
      "<loc>https://dennisloska.com/privacy</loc>",
    );
    expect(Seo.buildLlmsTxt("https://dennisloska.com")).toContain("https://loska.dev/");
    expect(JSON.parse(Seo.buildManifest()).name).toBe("Dennis Loska");
  });

  test("Ascent models snakes, Jacob's ladder, deep descent, and summit completion", () => {
    const start = Ascent.createInitialState();
    expect(start.currentTile.title).toBe("The Shore");

    // Shore (3) + 2 -> index 5 (Snake of Complexity -> slides back to Shore 3)
    const afterSnake = Ascent.step(start, 2);
    expect(afterSnake.lastOutcome).toBe("snake");
    expect(afterSnake.tileIndex).toBe(3);
    expect(afterSnake.snakesSurvived).toBe(1);

    // Shore (3) + 3 -> index 6 (Jacob's Ladder -> climbs to The Threshold 8)
    const afterLadder = Ascent.step(afterSnake, 3);
    expect(afterLadder.lastOutcome).toBe("ladder");
    expect(afterLadder.tileIndex).toBe(8);
    expect(afterLadder.laddersClimbed).toBe(1);

    // Threshold (8) + 1 -> index 9 (The Summit)
    const atSummit = Ascent.step(afterLadder, 1);
    expect(atSummit.reachedSummit).toBe(true);
    expect(atSummit.lastOutcome).toBe("summit");
    expect(atSummit.currentTile.code).toBe("+06");

    // Descending into the deep resets summit state to index 0
    const deep = Ascent.descendIntoDeep(start);
    expect(deep.tileIndex).toBe(0);
    expect(deep.lastOutcome).toBe("deep");
    expect(Ascent.elevationLabel(0.95).label).toBe("THE SUMMIT");
  });

  test("Atmosphere resolves palettes and enforces strict weave: 0 invariant", () => {
    const nightChiaroscuro = Atmosphere.resolvePalette({
      theme: "night",
      lens: "chiaroscuro",
      reducedMotion: false,
    });
    const nightDream = Atmosphere.resolvePalette({
      theme: "night",
      lens: "dreamcore",
      reducedMotion: false,
    });
    expect(nightChiaroscuro.weave).toBe(0);
    expect(nightDream.weave).toBe(0);
    expect(nightDream.dreamcoreMix).toBe(1);
    expect(Atmosphere.toggleTheme("night")).toBe("day");
    expect(Atmosphere.toggleLens("chiaroscuro")).toBe("dreamcore");
  });

  test("Typed content store stays rich, non-empty, and free of em-dashes", () => {
    const serialized = JSON.stringify({
      hero: ProfileData.HERO,
      origins: ProfileData.ORIGINS,
      pillars: ProfileData.PILLARS,
      curiosities: CuriositiesData.ITEMS,
      ladder: LadderData.TILES,
      worlds: WorldsData.DOORWAYS,
    });
    expect(serialized.includes("\u2014")).toBe(false);
    expect(CuriositiesData.ITEMS.length).toBeGreaterThanOrEqual(10);
    expect(WorldsData.DOORWAYS).toHaveLength(4);
  });
});
