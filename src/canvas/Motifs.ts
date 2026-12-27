import { Container, Graphics } from "pixi.js";

export namespace Motifs {
  export const SANCTUARY_MIN_X = 0.22;
  export const SANCTUARY_MAX_X = 0.78;
  export const DEFAULT_MOTE_COUNT = 34;
  export const DREAMCORE_FPS = 6;
  export const DEFAULT_SEED = 0x105ca77;

  export interface MoteSeed {
    readonly side: "left" | "right";
    readonly normX: number;
    readonly normY: number;
    readonly radius: number;
    readonly phase: number;
    readonly speed: number;
    readonly parallax: number;
    readonly baseAlpha: number;
  }

  export interface RungSeed {
    readonly side: "left" | "right";
    readonly normX: number;
    readonly normY: number;
    readonly halfWidth: number;
    readonly phase: number;
    readonly baseAlpha: number;
  }

  export interface DreamMotifSeed {
    readonly kind: "sparkle" | "diamond";
    readonly side: "left" | "right";
    readonly normX: number;
    readonly normY: number;
    readonly size: number;
    readonly phase: number;
    readonly spinDir: number;
    readonly baseAlpha: number;
  }

  export interface MotifsPaletteState {
    readonly starColor: number;
    readonly prismColor: number;
    readonly dreamcoreMix: number;
    readonly isLightTheme: boolean;
  }

  export interface MotifsLayer {
    readonly container: Container;
    readonly moteCount: number;
    resize(width: number, height: number): void;
    update(
      dt: number,
      time: number,
      scroll: number,
      pointerX: number,
      pointerY: number,
      palette: MotifsPaletteState,
    ): void;
    destroy(): void;
  }

  interface PooledMote {
    readonly graphic: Graphics;
    readonly seed: MoteSeed;
  }

  interface PooledRung {
    readonly graphic: Graphics;
    readonly seed: RungSeed;
  }

  interface PooledDreamMotif {
    readonly graphic: Graphics;
    readonly seed: DreamMotifSeed;
  }

  /**
   * Deterministic mulberry32 PRNG returning floats in [0, 1).
   */
  export function createMulberry32(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Quantizes continuous seconds to stepped frame-rate intervals (e.g. 6 fps)
   * for crisp animation contrast in Dreamcore mode.
   */
  export function stepQuantize(time: number, fps: number): number {
    if (!Number.isFinite(time) || !Number.isFinite(fps) || fps <= 0) {
      return 0;
    }
    return Math.floor(time * fps) / fps;
  }

  /**
   * Generates a deterministic layout of starlight motes strictly confined to outer
   * left/right margins so the central reading sanctuary stays uncluttered.
   */
  export function generateMoteLayout(
    count: number = DEFAULT_MOTE_COUNT,
    seed: number = DEFAULT_SEED,
  ): readonly MoteSeed[] {
    const safeCount = Math.max(0, Math.floor(count));
    const rand = createMulberry32(seed);
    const items: MoteSeed[] = [];
    const marginPad = 0.035;
    const leftSpan = SANCTUARY_MIN_X - marginPad - 0.015;
    const rightStart = SANCTUARY_MAX_X + 0.015;
    const rightSpan = 1 - marginPad - rightStart;

    for (let i = 0; i < safeCount; i++) {
      const side: "left" | "right" = i % 2 === 0 ? "left" : "right";
      const laneProgress = (i + 0.5) / Math.max(safeCount, 1);
      const jitterY = (rand() - 0.5) * 0.09;
      const normY = Math.min(0.96, Math.max(0.04, laneProgress + jitterY));
      const normX =
        side === "left"
          ? marginPad + rand() * leftSpan
          : rightStart + rand() * rightSpan;

      items.push({
        side,
        normX,
        normY,
        radius: 1.1 + rand() * 1.9,
        phase: rand() * Math.PI * 2,
        speed: 0.45 + rand() * 0.9,
        parallax: 0.4 + rand() * 0.85,
        baseAlpha: 0.24 + rand() * 0.44,
      });
    }

    return items;
  }

  /**
   * Generates faint golden Jacob's Ladder rungs tucked along outer left/right margins.
   */
  export function generateRungLayout(seed: number = DEFAULT_SEED + 19): readonly RungSeed[] {
    const rand = createMulberry32(seed);
    const rungs: RungSeed[] = [];
    const count = 10;

    for (let i = 0; i < count; i++) {
      const isRight = i < 7;
      const normY = isRight
        ? 0.14 + (i / 6) * 0.72
        : 0.22 + ((i - 7) / 2) * 0.54;
      const normX = isRight ? 0.86 + (rand() - 0.5) * 0.035 : 0.11 + (rand() - 0.5) * 0.03;

      rungs.push({
        side: isRight ? "right" : "left",
        normX,
        normY,
        halfWidth: isRight ? 16 + rand() * 12 : 10 + rand() * 8,
        phase: rand() * Math.PI * 2,
        baseAlpha: isRight ? 0.18 + rand() * 0.14 : 0.12 + rand() * 0.08,
      });
    }

    return rungs;
  }

  /**
   * Generates deterministic outer-margin positions for Dreamcore 4-point pixel sparkles
   * and hollow prism diamonds (never inside the center reading sanctuary).
   */
  export function generateDreamcoreSeeds(
    seed: number = DEFAULT_SEED + 97,
  ): readonly DreamMotifSeed[] {
    const rand = createMulberry32(seed);
    const seeds: DreamMotifSeed[] = [];
    const sparkleCount = 8;
    const diamondCount = 6;
    const total = sparkleCount + diamondCount;

    for (let i = 0; i < total; i++) {
      const kind: "sparkle" | "diamond" = i < sparkleCount ? "sparkle" : "diamond";
      const side: "left" | "right" = i % 2 === 0 ? "left" : "right";
      const normX =
        side === "left"
          ? 0.045 + rand() * (SANCTUARY_MIN_X - 0.075)
          : SANCTUARY_MAX_X + 0.03 + rand() * (0.955 - (SANCTUARY_MAX_X + 0.03));
      const normY = 0.09 + ((i + 0.35 + rand() * 0.3) / total) * 0.82;

      seeds.push({
        kind,
        side,
        normX,
        normY,
        size: kind === "sparkle" ? 5 + rand() * 5 : 8 + rand() * 7,
        phase: rand() * Math.PI * 2,
        spinDir: i % 2 === 0 ? 1 : -1,
        baseAlpha: kind === "sparkle" ? 0.42 + rand() * 0.32 : 0.28 + rand() * 0.26,
      });
    }

    return seeds;
  }

  function buildSparkleGraphic(size: number): Graphics {
    const g = new Graphics();
    const inner = size * 0.24;
    g.poly([
      0, -size,
      inner, -inner,
      size, 0,
      inner, inner,
      0, size,
      -inner, inner,
      -size, 0,
      -inner, -inner,
    ]).fill({ color: 0xffffff });
    return g;
  }

  function buildPrismDiamondGraphic(size: number): Graphics {
    const g = new Graphics();
    const inner = size * 0.56;
    g.poly([0, -size, size * 0.78, 0, 0, size, -size * 0.78, 0]).stroke({
      color: 0xffffff,
      width: 1.25,
    });
    g.poly([0, -inner, inner * 0.78, 0, 0, inner, -inner * 0.78, 0]).stroke({
      color: 0xffffff,
      width: 0.9,
      alpha: 0.65,
    });
    return g;
  }

  /**
   * Original engraved geometric 6-wing seraph-eye emblem tucked subtly in the upper-right margin.
   */
  function buildSeraphEmblem(): {
    readonly root: Container;
    readonly wings: Graphics;
    readonly eye: Graphics;
    readonly pupil: Graphics;
  } {
    const root = new Container({ label: "seraph-emblem" });
    const wings = new Graphics();
    const wingAngles = [-0.88, -0.34, 0.24, Math.PI - 0.24, Math.PI + 0.34, Math.PI + 0.88];
    const wingLengths = [34, 42, 32, 32, 42, 34];

    for (let i = 0; i < wingAngles.length; i++) {
      const angle = wingAngles[i] ?? 0;
      const len = wingLengths[i] ?? 34;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const perpX = -sinA;
      const perpY = cosA;

      const baseX = cosA * 12;
      const baseY = sinA * 12;
      const midX = cosA * (12 + len * 0.52);
      const midY = sinA * (12 + len * 0.52);
      const tipX = cosA * (12 + len);
      const tipY = sinA * (12 + len);
      const halfSpread = 4.5 + (i === 1 || i === 4 ? 1.8 : 0);

      wings
        .poly([
          baseX,
          baseY,
          midX + perpX * halfSpread,
          midY + perpY * halfSpread,
          tipX,
          tipY,
          midX - perpX * halfSpread * 0.72,
          midY - perpY * halfSpread * 0.72,
        ])
        .stroke({ color: 0xffffff, width: 1.15, alpha: 0.82 });
    }

    const eye = new Graphics();
    eye
      .moveTo(-16, 0)
      .quadraticCurveTo(0, -10.5, 16, 0)
      .quadraticCurveTo(0, 10.5, -16, 0)
      .stroke({ color: 0xffffff, width: 1.35 });
    eye.circle(0, 0, 5.2).stroke({ color: 0xffffff, width: 1.1, alpha: 0.9 });

    const pupil = new Graphics();
    pupil
      .poly([0, -3.2, 2.2, 0, 0, 3.2, -2.2, 0])
      .fill({ color: 0xffffff });

    root.addChild(wings, eye, pupil);
    return { root, wings, eye, pupil };
  }

  /**
   * Original geometric spiral portal ring tucked in the lower-left margin.
   */
  function buildPortalRing(): {
    readonly root: Container;
    readonly outerArc: Graphics;
    readonly innerArc: Graphics;
  } {
    const root = new Container({ label: "portal-ring" });
    const outerArc = new Graphics();
    const innerArc = new Graphics();

    outerArc.arc(0, 0, 34, 0.2, Math.PI * 1.15).stroke({ color: 0xffffff, width: 1.2, alpha: 0.78 });
    outerArc
      .arc(0, 0, 34, Math.PI * 1.38, Math.PI * 1.92)
      .stroke({ color: 0xffffff, width: 1.2, alpha: 0.56 });

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      outerArc
        .moveTo(Math.cos(a) * 38, Math.sin(a) * 38)
        .lineTo(Math.cos(a) * 42, Math.sin(a) * 42)
        .stroke({ color: 0xffffff, width: 1, alpha: 0.55 });
    }

    innerArc.arc(0, 0, 22, 0.5, Math.PI * 1.45).stroke({ color: 0xffffff, width: 1.1, alpha: 0.8 });
    innerArc.arc(0, 0, 12, -0.3, Math.PI * 1.1).stroke({ color: 0xffffff, width: 1, alpha: 0.65 });

    root.addChild(outerArc, innerArc);
    return { root, outerArc, innerArc };
  }

  /**
   * Creates the pooled vector motifs layer with zero per-frame heap allocations.
   */
  export function createLayer(
    width: number,
    height: number,
    seed: number = DEFAULT_SEED,
  ): MotifsLayer {
    let viewW = Math.max(1, width);
    let viewH = Math.max(1, height);

    const container = new Container({ label: "motifs-layer" });
    const chiaroscuroContainer = new Container({ label: "chiaroscuro-motifs" });
    const dreamcoreContainer = new Container({ label: "dreamcore-motifs" });
    dreamcoreContainer.visible = false;
    container.addChild(chiaroscuroContainer, dreamcoreContainer);

    // Pre-allocate Chiaroscuro starlight motes.
    const moteSeeds = generateMoteLayout(DEFAULT_MOTE_COUNT, seed);
    const motes: PooledMote[] = new Array<PooledMote>(moteSeeds.length);
    for (let i = 0; i < moteSeeds.length; i++) {
      const item = moteSeeds[i]!;
      const g = new Graphics();
      g.circle(0, 0, item.radius).fill({ color: 0xffffff });
      chiaroscuroContainer.addChild(g);
      motes[i] = { graphic: g, seed: item };
    }

    // Pre-allocate faint golden Jacob's Ladder rungs along outer margins.
    const rungSeeds = generateRungLayout(seed + 19);
    const rungs: PooledRung[] = new Array<PooledRung>(rungSeeds.length);
    for (let i = 0; i < rungSeeds.length; i++) {
      const item = rungSeeds[i]!;
      const g = new Graphics();
      g.rect(-item.halfWidth, -0.75, item.halfWidth * 2, 1.5).fill({ color: 0xffffff });
      chiaroscuroContainer.addChild(g);
      rungs[i] = { graphic: g, seed: item };
    }

    // Pre-allocate Dreamcore 4-point sparkles & hollow prism diamonds.
    const dreamSeeds = generateDreamcoreSeeds(seed + 97);
    const dreamMotifs: PooledDreamMotif[] = new Array<PooledDreamMotif>(dreamSeeds.length);
    for (let i = 0; i < dreamSeeds.length; i++) {
      const item = dreamSeeds[i]!;
      const g =
        item.kind === "sparkle"
          ? buildSparkleGraphic(item.size)
          : buildPrismDiamondGraphic(item.size);
      dreamcoreContainer.addChild(g);
      dreamMotifs[i] = { graphic: g, seed: item };
    }

    // Pre-allocate Dreamcore seraph-eye emblem & spiral portal ring.
    const seraph = buildSeraphEmblem();
    const portal = buildPortalRing();
    dreamcoreContainer.addChild(seraph.root, portal.root);

    let lastQuantizedTime = -1;
    let lastStarColor = -1;
    let lastPrismColor = -1;
    let lastScrollQuantized = -1;
    let forceDreamRefresh = true;

    return {
      container,
      moteCount: motes.length,
      resize(nextWidth: number, nextHeight: number) {
        viewW = Math.max(1, nextWidth);
        viewH = Math.max(1, nextHeight);
        forceDreamRefresh = true;
      },
      update(
        _dt: number,
        time: number,
        scroll: number,
        pointerX: number,
        pointerY: number,
        palette: MotifsPaletteState,
      ) {
        const clampedScroll = scroll < 0 ? 0 : scroll > 1 ? 1 : scroll;
        const ptrX = pointerX < -1 ? -1 : pointerX > 1 ? 1 : pointerX;
        const ptrY = pointerY < -1 ? -1 : pointerY > 1 ? 1 : pointerY;
        const themeAlphaScale = palette.isLightTheme ? 0.72 : 1.0;

        // 1. Update Chiaroscuro starlight motes smoothly every frame (zero allocations).
        const driftSpan = viewH * 0.16;
        for (let i = 0; i < motes.length; i++) {
          const entry = motes[i]!;
          const s = entry.seed;
          const g = entry.graphic;

          const rawY = s.normY * viewH - clampedScroll * driftSpan * s.parallax;
          const wrappedY = ((rawY % viewH) + viewH) % viewH;
          const swayX = Math.sin(time * s.speed * 0.5 + s.phase) * 5.5;
          const baseX = s.normX * viewW + swayX + ptrX * 9.0 * s.parallax;
          const yPos = wrappedY + ptrY * 6.0 * s.parallax;

          const twinkle = 0.58 + 0.42 * Math.sin(time * s.speed * 1.4 + s.phase);
          g.x = baseX;
          g.y = yPos;
          g.alpha = s.baseAlpha * twinkle * themeAlphaScale;
          g.tint = palette.starColor;
        }

        // 2. Update faint golden ladder rungs along outer margins.
        const rungBoost = 0.65 + 0.55 * clampedScroll;
        for (let i = 0; i < rungs.length; i++) {
          const entry = rungs[i]!;
          const s = entry.seed;
          const g = entry.graphic;

          const rawY = s.normY * viewH - clampedScroll * viewH * 0.12;
          const wrappedY = ((rawY % viewH) + viewH) % viewH;
          const pulse = 0.74 + 0.26 * Math.sin(time * 0.65 + s.phase);

          g.x = s.normX * viewW + ptrX * 5.0;
          g.y = wrappedY + ptrY * 4.0;
          g.alpha = s.baseAlpha * pulse * rungBoost * themeAlphaScale;
          g.scale.x = 0.92 + 0.12 * pulse;
          g.tint = palette.starColor;
        }

        // 3. Dreamcore layer: fades in smoothly when dreamcoreMix > 0.05, stepped at 6 fps.
        const mix = palette.dreamcoreMix;
        if (mix <= 0.05) {
          dreamcoreContainer.visible = false;
          dreamcoreContainer.alpha = 0;
          return;
        }

        dreamcoreContainer.visible = true;
        const normalizedFade = (mix - 0.05) / 0.95;
        dreamcoreContainer.alpha =
          (normalizedFade > 1 ? 1 : normalizedFade) * (palette.isLightTheme ? 0.78 : 0.94);

        const steppedTime = stepQuantize(time, DREAMCORE_FPS);
        const scrollBucket = Math.round(clampedScroll * 1000);
        if (
          !forceDreamRefresh &&
          steppedTime === lastQuantizedTime &&
          palette.starColor === lastStarColor &&
          palette.prismColor === lastPrismColor &&
          scrollBucket === lastScrollQuantized
        ) {
          return;
        }
        lastQuantizedTime = steppedTime;
        lastStarColor = palette.starColor;
        lastPrismColor = palette.prismColor;
        lastScrollQuantized = scrollBucket;
        forceDreamRefresh = false;

        // Compact screen safeguard: hide large side emblems on narrow mobile widths.
        const showEmblems = viewW >= 720;

        for (let i = 0; i < dreamMotifs.length; i++) {
          const entry = dreamMotifs[i]!;
          const s = entry.seed;
          const g = entry.graphic;

          const rawY = s.normY * viewH - clampedScroll * viewH * 0.09;
          const wrappedY = ((rawY % viewH) + viewH) % viewH;
          const stepOsc = Math.sin(steppedTime * 2.2 + s.phase);

          g.x = s.normX * viewW + ptrX * 7.5 + Math.cos(steppedTime * 1.1 + s.phase) * 4.0;
          g.y = wrappedY + ptrY * 5.5;
          g.rotation = s.kind === "diamond" ? steppedTime * 0.28 * s.spinDir + s.phase : stepOsc * 0.2;
          const scalePulse = s.kind === "sparkle" ? 0.78 + 0.36 * (0.5 + 0.5 * stepOsc) : 0.92 + 0.14 * stepOsc;
          g.scale.set(scalePulse, scalePulse);
          g.alpha = s.baseAlpha * (0.68 + 0.32 * (0.5 + 0.5 * stepOsc));
          g.tint = s.kind === "sparkle" ? palette.starColor : palette.prismColor;
        }

        seraph.root.visible = showEmblems;
        portal.root.visible = showEmblems;

        if (showEmblems) {
          const seraphScale = viewW >= 1200 ? 1.0 : 0.82;
          seraph.root.x = viewW * 0.89 + ptrX * 6.0;
          seraph.root.y = viewH * 0.17 + ptrY * 4.5 + Math.sin(steppedTime * 1.3) * 3.5;
          seraph.root.scale.set(seraphScale, seraphScale);
          seraph.wings.rotation = Math.sin(steppedTime * 0.85) * 0.06;
          seraph.wings.tint = palette.prismColor;
          seraph.eye.tint = palette.starColor;
          seraph.pupil.tint = palette.prismColor;
          seraph.pupil.x = ptrX * 2.4;
          seraph.pupil.y = ptrY * 1.4;
          seraph.root.alpha = 0.62 + 0.14 * Math.sin(steppedTime * 1.8);

          const portalScale = viewW >= 1200 ? 1.0 : 0.82;
          portal.root.x = viewW * 0.11 + ptrX * 5.0;
          portal.root.y = viewH * 0.8 + ptrY * 4.0;
          portal.root.scale.set(portalScale, portalScale);
          portal.outerArc.rotation = steppedTime * 0.24;
          portal.innerArc.rotation = -steppedTime * 0.38;
          portal.outerArc.tint = palette.prismColor;
          portal.innerArc.tint = palette.starColor;
          portal.root.alpha = 0.56 + 0.14 * Math.cos(steppedTime * 1.5);
        }
      },
      destroy() {
        container.destroy({ children: true });
      },
    };
  }
}
