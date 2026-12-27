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
  test("VERTEX_SOURCE and FRAGMENT_SOURCE pass GLSL validation and declare required uniforms", () => {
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

  test("createAtmosphereQuad updates uniforms in place and resizes cleanly", () => {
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
        bg: dreamPalette.bg,
        mid: dreamPalette.mid,
        accent: dreamPalette.accent,
        prism: dreamPalette.prism,
      });

      expect(quad.uniformGroup.uniforms.uBg).toBe(bgRef);
      expect(quad.uniformGroup.uniforms.uTime).toBe(3.5);
      expect(quad.uniformGroup.uniforms.uScroll).toBe(0.75);
      expect(quad.uniformGroup.uniforms.uDreamMix).toBe(1.0);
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

  test("generateMoteLayout is deterministic via mulberry32 and keeps center reading sanctuary clear", () => {
    const first = Motifs.generateMoteLayout(34, 4242);
    const second = Motifs.generateMoteLayout(34, 4242);
    expect(first).toEqual(second);
    expect(first).toHaveLength(34);

    let leftCount = 0;
    let rightCount = 0;
    for (const mote of first) {
      if (mote.side === "left") {
        leftCount += 1;
        expect(mote.normX).toBeLessThanOrEqual(Motifs.SANCTUARY_MIN_X);
      } else {
        rightCount += 1;
        expect(mote.normX).toBeGreaterThanOrEqual(Motifs.SANCTUARY_MAX_X);
      }
      expect(mote.normY).toBeGreaterThanOrEqual(0.04);
      expect(mote.normY).toBeLessThanOrEqual(0.96);
    }

    expect(leftCount).toBe(17);
    expect(rightCount).toBe(17);
  });

  test("generateDreamcoreSeeds keeps sparkles and prism diamonds strictly in outer margins", () => {
    const seeds = Motifs.generateDreamcoreSeeds(999);
    expect(seeds.length).toBeGreaterThanOrEqual(10);
    for (const item of seeds) {
      const outsideSanctuary =
        item.normX <= Motifs.SANCTUARY_MIN_X || item.normX >= Motifs.SANCTUARY_MAX_X;
      expect(outsideSanctuary).toBe(true);
    }
  });

  test("createLayer pools motes and toggles dreamcore sublayer visibility cleanly", () => {
    const layer = Motifs.createLayer(1280, 720);
    expect(layer.moteCount).toBeGreaterThanOrEqual(28);
    expect(layer.moteCount).toBeLessThanOrEqual(40);

    const chiaroscuroContainer = layer.container.children[0];
    const dreamcoreContainer = layer.container.children[1];
    expect(chiaroscuroContainer).toBeDefined();
    expect(dreamcoreContainer).toBeDefined();

    layer.update(0.016, 0.5, 0.2, 0.1, -0.1, {
      starColor: 0xe6c47a,
      prismColor: 0x8df4ff,
      dreamcoreMix: 0,
      isLightTheme: false,
    });
    expect(dreamcoreContainer?.visible).toBe(false);

    layer.update(0.016, 0.5, 0.2, 0.1, -0.1, {
      starColor: 0xf5b8fa,
      prismColor: 0x8ef7ff,
      dreamcoreMix: 1,
      isLightTheme: false,
    });
    expect(dreamcoreContainer?.visible).toBe(true);
    expect(dreamcoreContainer?.alpha).toBeGreaterThan(0.5);

    layer.resize(640, 800);
    layer.update(0.016, 0.5, 0.2, 0, 0, {
      starColor: 0xd63c8b,
      prismColor: 0x4b74eb,
      dreamcoreMix: 0.85,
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
      theme: "parchment",
      lens: "dreamcore",
      reducedMotion: true,
    });
    expect(controller.getStats().paused).toBe(true);

    // Switching reducedMotion off updates controller cleanly even in headless fallback.
    controller.setAtmosphere({
      theme: "night",
      lens: "dreamcore",
      reducedMotion: false,
    });

    // Dispose must be clean and idempotent.
    controller.dispose();
    controller.dispose();
    expect(controller.getStats().paused).toBe(true);
  });
});
