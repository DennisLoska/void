import { beforeEach, describe, expect, test } from "bun:test";
import { Motifs } from "../../src/canvas/Motifs";
import { Shaders } from "../../src/canvas/Shaders";
import { Stage } from "../../src/canvas/Stage";
import { Logger } from "../../src/core/Logger";
import { Atmosphere } from "../../src/domain/Atmosphere";

function createFakeContainer(width = 1280, height = 720): HTMLElement {
  const children: unknown[] = [];
  return {
    clientWidth: width,
    clientHeight: height,
    appendChild(node: unknown) {
      children.push(node);
      return node;
    },
    removeChild(node: unknown) {
      const idx = children.indexOf(node);
      if (idx >= 0) children.splice(idx, 1);
      return node;
    },
  } as unknown as HTMLElement;
}

describe("Shaders namespace", () => {
  test("VERTEX_SOURCE and FRAGMENT_SOURCE pass GLSL validation and declare living-canvas uniforms", () => {
    const vertResult = Shaders.validateGlslSource(Shaders.VERTEX_SOURCE);
    expect(vertResult.valid).toBe(true);
    expect(vertResult.errors).toEqual([]);

    const fragResult = Shaders.validateGlslSource(Shaders.FRAGMENT_SOURCE);
    expect(fragResult.valid).toBe(true);
    expect(fragResult.errors).toEqual([]);

    for (const uniform of [
      "uTime",
      "uRes",
      "uScroll",
      "uPointer",
      "uDreamMix",
      "uBreath",
      "uPulse",
      "uHasArt",
      "uArtMix",
      "uBg",
      "uMid",
      "uAccent",
      "uPrism",
    ]) {
      expect(Shaders.FRAGMENT_SOURCE).toContain(uniform);
    }

    expect(Shaders.VERTEX_SOURCE).not.toMatch(/\buWeave\b/i);
    expect(Shaders.FRAGMENT_SOURCE).not.toMatch(/\buWeave\b/i);
    expect(Shaders.VERTEX_SOURCE.includes("\u2014")).toBe(false);
    expect(Shaders.FRAGMENT_SOURCE.includes("\u2014")).toBe(false);
  });

  test("computeLivingPulse returns smooth bounded polymetric breath and heartbeat values", () => {
    for (const t of [0, 1.5, 4.2, 12.7, 99.9, Number.NaN]) {
      const { breath, pulse } = Shaders.computeLivingPulse(t);
      expect(breath).toBeGreaterThanOrEqual(0);
      expect(breath).toBeLessThanOrEqual(1);
      expect(pulse).toBeGreaterThanOrEqual(0);
      expect(pulse).toBeLessThanOrEqual(1);
    }
  });

  test("validateGlslSource rejects unbalanced braces, missing main, uWeave, and unsafe pow()", () => {
    const brokenBrace = Shaders.validateGlslSource("void main() { float a = 1.0;");
    expect(brokenBrace.valid).toBe(false);
    expect(brokenBrace.errors.some((e) => e.includes("brace"))).toBe(true);

    const missingMain = Shaders.validateGlslSource("float helper(float x) { return x; }");
    expect(missingMain.valid).toBe(false);
    expect(missingMain.errors.some((e) => e.includes("main"))).toBe(true);

    const withWeave = Shaders.validateGlslSource(
      "uniform float uWeave;\nvoid main() { float a = uWeave; }",
    );
    expect(withWeave.valid).toBe(false);
    expect(withWeave.errors.some((e) => e.includes("uWeave"))).toBe(true);

    const unsafePow = Shaders.validateGlslSource(
      "void main() { float x = -0.5; float y = pow(x, 2.0); }",
    );
    expect(unsafePow.valid).toBe(false);
    expect(unsafePow.errors.some((e) => e.includes("pow"))).toBe(true);

    const safePow = Shaders.validateGlslSource(
      "void main() { float x = -0.5; float y = pow(max(x, 0.0) + 1e-6, 2.0); }",
    );
    expect(safePow.valid).toBe(true);
  });

  test("createAtmosphereQuad updates living uniforms in place and resizes cleanly", () => {
    const prevDocument = globalThis.document;
    (globalThis as { document?: unknown }).document = {
      createElement() {
        return {
          width: 1,
          height: 1,
          getContext() {
            return null;
          },
        };
      },
    };

    try {
      const palette = Atmosphere.resolvePalette({
        theme: "night",
        lens: "chiaroscuro",
        reducedMotion: false,
      });
      const quad = Shaders.createAtmosphereQuad(1280, 720, palette);
      const resRef = quad.uniformGroup.uniforms.uRes;
      const bgRef = quad.uniformGroup.uniforms.uBg;

      quad.resize(1920, 1080);
      expect(quad.uniformGroup.uniforms.uRes).toBe(resRef);
      expect(resRef[0]).toBe(1920);
      expect(resRef[1]).toBe(1080);
      expect(quad.mesh.scale.x).toBe(1920);
      expect(quad.mesh.scale.y).toBe(1080);

      const dreamPalette = Atmosphere.resolvePalette({
        theme: "night",
        lens: "dreamcore",
        reducedMotion: false,
      });
      quad.update({
        time: 3.5,
        scroll: 0.75,
        pointerX: 0.25,
        pointerY: -0.5,
        dreamMix: 1.0,
        breath: 0.82,
        pulse: 0.35,
        hasArt: 0,
        artMix: 0.5,
        bg: dreamPalette.bg,
        mid: dreamPalette.mid,
        accent: dreamPalette.accent,
        prism: dreamPalette.prism,
      });

      expect(quad.uniformGroup.uniforms.uBg).toBe(bgRef);
      expect(quad.uniformGroup.uniforms.uTime).toBe(3.5);
      expect(quad.uniformGroup.uniforms.uScroll).toBe(0.75);
      expect(quad.uniformGroup.uniforms.uDreamMix).toBe(1.0);
      expect(quad.uniformGroup.uniforms.uBreath).toBeCloseTo(0.82, 5);
      expect(quad.uniformGroup.uniforms.uPulse).toBeCloseTo(0.35, 5);
      expect(bgRef[2]).toBeCloseTo(dreamPalette.bg[2], 5);

      quad.destroy();
    } finally {
      (globalThis as { document?: unknown }).document = prevDocument;
    }
  });
});

describe("Motifs namespace", () => {
  test("stepQuantize produces crisp 6 fps stepped cadence and guards invalid inputs", () => {
    expect(Motifs.stepQuantize(0, 6)).toBe(0);
    expect(Motifs.stepQuantize(0.16, 6)).toBe(0);
    expect(Motifs.stepQuantize(0.17, 6)).toBeCloseTo(1 / 6, 6);
    expect(Motifs.stepQuantize(0.34, 6)).toBeCloseTo(2 / 6, 6);
    expect(Motifs.stepQuantize(1.0, 6)).toBeCloseTo(1, 6);
    expect(Motifs.stepQuantize(1.25, 0)).toBe(0);
    expect(Motifs.stepQuantize(Number.NaN, 6)).toBe(0);
  });

  test("computeBlinkScale and clampGazeOffset keep living eyes smooth and bounded", () => {
    expect(Motifs.computeBlinkScale(0.13, 6.0, 0)).toBeLessThan(0.12);
    expect(Motifs.computeBlinkScale(2.5, 6.0, 0)).toBe(1);
    expect(Motifs.computeBlinkScale(Number.NaN, 6.0, 0)).toBe(1);

    const clamped = Motifs.clampGazeOffset(2, 2, 4.2, 2.3);
    expect(Math.hypot(clamped.x / 4.2, clamped.y / 2.3)).toBeLessThanOrEqual(1.0001);
  });

  test("computeShootingStarEnvelope stays bounded at edges and peaks smoothly mid-arc", () => {
    expect(Motifs.computeShootingStarEnvelope(-0.2)).toEqual({ alpha: 0, eased: 0 });
    expect(Motifs.computeShootingStarEnvelope(0)).toEqual({ alpha: 0, eased: 0 });
    expect(Motifs.computeShootingStarEnvelope(1)).toEqual({ alpha: 0, eased: 1 });
    expect(Motifs.computeShootingStarEnvelope(1.5)).toEqual({ alpha: 0, eased: 1 });
    expect(Motifs.computeShootingStarEnvelope(Number.NaN)).toEqual({ alpha: 0, eased: 0 });

    const mid = Motifs.computeShootingStarEnvelope(0.5);
    expect(mid.alpha).toBeGreaterThan(0.7);
    expect(mid.alpha).toBeLessThanOrEqual(1);
    expect(mid.eased).toBeCloseTo(0.75, 5);
  });

  test("generateMoteLayout spans full living canvas deterministically with mixed particle kinds", () => {
    const first = Motifs.generateMoteLayout(96, 4242);
    const second = Motifs.generateMoteLayout(96, 4242);
    expect(first).toEqual(second);
    expect(first).toHaveLength(96);

    const kinds = new Set(first.map((m) => m.kind));
    expect(kinds.has("firefly")).toBe(true);
    expect(kinds.has("sparkle")).toBe(true);
    expect(kinds.has("orb")).toBe(true);
    expect(kinds.has("feather")).toBe(true);

    const hasCenterMotes = first.some((m) => m.normX > 0.3 && m.normX < 0.7);
    expect(hasCenterMotes).toBe(true);
    for (const mote of first) {
      expect(mote.normX).toBeGreaterThanOrEqual(0.02);
      expect(mote.normX).toBeLessThanOrEqual(0.98);
      expect(mote.normY).toBeGreaterThanOrEqual(0.02);
      expect(mote.normY).toBeLessThanOrEqual(0.98);
    }
  });

  test("generateDreamcoreSeeds builds rich full-canvas stepped motifs", () => {
    const seeds = Motifs.generateDreamcoreSeeds(999);
    expect(seeds.length).toBeGreaterThanOrEqual(20);
    for (const item of seeds) {
      expect(item.normX).toBeGreaterThanOrEqual(0.03);
      expect(item.normX).toBeLessThanOrEqual(0.97);
    }
  });

  test("createLayer pools living motes, blinking eyes, pointer trail, and dreamcore sublayer", () => {
    const layer = Motifs.createLayer(1280, 720);
    expect(layer.moteCount).toBe(Motifs.DEFAULT_MOTE_COUNT);
    expect(layer.trailCapacity).toBe(Motifs.TRAIL_POOL_SIZE);
    expect(layer.container.children).toHaveLength(4);

    const ambientContainer = layer.container.children[0];
    const dreamcoreContainer = layer.container.children[1];
    expect(ambientContainer).toBeDefined();
    expect(dreamcoreContainer).toBeDefined();

    layer.update(0.016, 0.5, 0.2, 0.1, -0.1, {
      starColor: 0xe6c47a,
      prismColor: 0x8df4ff,
      dreamcoreMix: 0,
      breath: 0.65,
      pulse: 0.2,
      isLightTheme: false,
    });
    expect(dreamcoreContainer?.visible).toBe(false);

    layer.update(0.016, 0.7, 0.3, 0.45, -0.35, {
      starColor: 0xf5b8fa,
      prismColor: 0x8ef7ff,
      dreamcoreMix: 1,
      breath: 0.8,
      pulse: 0.5,
      isLightTheme: false,
    });
    expect(dreamcoreContainer?.visible).toBe(true);
    expect(dreamcoreContainer?.alpha).toBeGreaterThan(0.5);

    layer.resize(640, 800);
    layer.update(0.016, 0.9, 0.4, 0, 0, {
      starColor: 0xd63c8b,
      prismColor: 0x4b74eb,
      dreamcoreMix: 0.85,
      breath: 0.4,
      pulse: 0.1,
      isLightTheme: true,
    });
    expect(dreamcoreContainer?.visible).toBe(true);

    layer.destroy();
  });
});

describe("Stage namespace lifecycle", () => {
  beforeEach(() => {
    Logger.clear();
    Logger.configure({ level: "silent", sink: null });
  });

  test("gracefully falls back when WebGL is unavailable and respects reducedMotion lifecycle", async () => {
    const container = createFakeContainer(1440, 900);
    const statsHistory: Atmosphere.StageStats[] = [];

    const controller = await Stage.mount({
      container,
      initial: {
        theme: "night",
        lens: "chiaroscuro",
        reducedMotion: true,
      },
      onStats(stats) {
        statsHistory.push(stats);
      },
    });

    const initialStats = controller.getStats();
    expect(initialStats.loaded).toBe(true);
    expect(initialStats.renderer).toBe("canvas-fallback");
    expect(initialStats.paused).toBe(true);
    expect(statsHistory.length).toBeGreaterThanOrEqual(1);

    controller.setScrollProgress(0.65);
    controller.setPointer(0.4, -0.2);
    controller.setAtmosphere({
      theme: "day",
      lens: "dreamcore",
      reducedMotion: true,
    });
    expect(controller.getStats().paused).toBe(true);

    controller.setAtmosphere({
      theme: "night",
      lens: "dreamcore",
      reducedMotion: false,
    });

    controller.dispose();
    controller.dispose();
    expect(controller.getStats().paused).toBe(true);
  });

  test("shouldMarkStageLive requires hardware GPU, healthy context, and bound art texture", () => {
    expect(Stage.shouldMarkStageLive(1, false, false)).toBe(true);
    expect(Stage.shouldMarkStageLive(0, false, false)).toBe(false);
    expect(Stage.shouldMarkStageLive(1, true, false)).toBe(false);
    expect(Stage.shouldMarkStageLive(1, false, true)).toBe(false);
  });
});
