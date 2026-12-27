import { Container, Graphics } from "pixi.js";

export namespace Motifs {
  export const DEFAULT_MOTE_COUNT = 156;
  export const TRAIL_POOL_SIZE = 36;
  export const RIPPLE_POOL_SIZE = 6;
  export const SHOOTING_STAR_POOL_SIZE = 4;
  export const DREAMCORE_FPS = 6;
  export const DEFAULT_SEED = 0x105ca77;

  export interface MoteSeed {
    readonly kind: "firefly" | "sparkle" | "orb" | "feather";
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
    readonly kind: "sparkle" | "diamond" | "dither";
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
    readonly breath: number;
    readonly pulse: number;
    readonly isLightTheme: boolean;
  }

  export interface MotifsLayer {
    readonly container: Container;
    readonly moteCount: number;
    readonly trailCapacity: number;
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

  interface PooledRipple {
    readonly graphic: Graphics;
    readonly normX: number;
    readonly normY: number;
    readonly phaseOffset: number;
    readonly periodSec: number;
  }

  interface PooledTrailSpark {
    readonly graphic: Graphics;
    x: number;
    y: number;
    vy: number;
    age: number;
    life: number;
    active: boolean;
  }

  interface PooledShootingStar {
    readonly graphic: Graphics;
    startX: number;
    startY: number;
    vx: number;
    vy: number;
    angle: number;
    age: number;
    life: number;
    active: boolean;
  }

  interface LivingEyeNode {
    readonly root: Container;
    readonly wings: Graphics | null;
    readonly lidGroup: Container;
    readonly eyeOutline: Graphics;
    readonly iris: Graphics;
    readonly pupil: Graphics;
    readonly normX: number;
    readonly normY: number;
    readonly scale: number;
    readonly blinkPeriod: number;
    readonly blinkOffset: number;
    readonly maxRx: number;
    readonly maxRy: number;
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
   * for nostalgic frame-rate contrast in Dreamcore mode.
   */
  export function stepQuantize(time: number, fps: number): number {
    if (!Number.isFinite(time) || !Number.isFinite(fps) || fps <= 0) {
      return 0;
    }
    return Math.floor(time * fps) / fps;
  }

  /**
   * Computes a smooth autonomous blink lid-scale envelope in [0.06, 1.0].
   */
  export function computeBlinkScale(timeSec: number, periodSec: number, offsetSec: number): number {
    if (!Number.isFinite(timeSec) || !Number.isFinite(periodSec) || periodSec <= 0.5) {
      return 1;
    }
    const local = ((timeSec + offsetSec) % periodSec + periodSec) % periodSec;
    const closeDur = 0.13;
    const openDur = 0.22;
    if (local < closeDur) {
      const p = local / closeDur;
      return 1 - 0.94 * (p * p);
    }
    if (local < closeDur + openDur) {
      const p = (local - closeDur) / openDur;
      const eased = 1 - (1 - p) * (1 - p);
      return 0.06 + 0.94 * eased;
    }
    return 1;
  }

  /**
   * Clamps normalized pointer [-1, 1] smoothly inside an elliptical iris socket.
   */
  export function clampGazeOffset(
    ptrX: number,
    ptrY: number,
    maxRx: number,
    maxRy: number,
  ): { readonly x: number; readonly y: number } {
    const cx = Number.isFinite(ptrX) ? Math.max(-1, Math.min(1, ptrX)) : 0;
    const cy = Number.isFinite(ptrY) ? Math.max(-1, Math.min(1, ptrY)) : 0;
    const mag = Math.hypot(cx, cy);
    const scale = mag > 1 ? 1 / mag : 1;
    return { x: cx * scale * maxRx, y: cy * scale * maxRy };
  }

  /**
   * Computes smooth shooting-star opacity & progress envelope in [0, 1] for a streak lifecycle.
   */
  export function computeShootingStarEnvelope(progress: number): {
    readonly alpha: number;
    readonly eased: number;
  } {
    if (!Number.isFinite(progress) || progress <= 0 || progress >= 1) {
      return { alpha: 0, eased: progress >= 1 ? 1 : 0 };
    }
    const eased = 1 - (1 - progress) * (1 - progress);
    const alpha = Math.sin(progress * Math.PI) * (1 - progress * 0.25);
    return { alpha, eased };
  }

  function buildShootingStarGraphic(): Graphics {
    const g = new Graphics();
    // Slender silver-violet comet streak trailing behind origin (0, 0) along -X axis.
    g.poly([-84, 0, -26, -1.2, 0, 0, -26, 1.2]).fill({ color: 0xffffff, alpha: 0.42 });
    g.poly([-34, 0, -8, -1.6, 2, 0, -8, 1.6]).fill({ color: 0xffffff, alpha: 0.92 });
    g.poly([0, -4.5, 1.1, -1.1, 4.5, 0, 1.1, 1.1, 0, 4.5, -1.1, 1.1, -4.5, 0, -1.1, -1.1]).fill({
      color: 0xffffff,
    });
    return g;
  }

  /**
   * Generates a full-canvas organic field of fireflies, 4-point pixel sparkles,
   * translucent prism orbs, and slow falling angel feathers.
   */
  export function generateMoteLayout(
    count: number = DEFAULT_MOTE_COUNT,
    seed: number = DEFAULT_SEED,
  ): readonly MoteSeed[] {
    const safeCount = Math.max(0, Math.floor(count));
    const rand = createMulberry32(seed);
    const items: MoteSeed[] = [];

    for (let i = 0; i < safeCount; i++) {
      const r = rand();
      const kind: MoteSeed["kind"] =
        r < 0.48 ? "firefly" : r < 0.78 ? "sparkle" : r < 0.92 ? "orb" : "feather";
      const normX = 0.02 + rand() * 0.96;
      const normY = 0.02 + rand() * 0.96;
      const radius =
        kind === "firefly"
          ? 1.1 + rand() * 2.1
          : kind === "sparkle"
            ? 3.0 + rand() * 4.5
            : kind === "orb"
              ? 4.2 + rand() * 6.5
              : 4.0 + rand() * 3.5;

      items.push({
        kind,
        normX,
        normY,
        radius,
        phase: rand() * Math.PI * 2,
        speed: 0.25 + rand() * 0.65,
        parallax: 0.25 + rand() * 0.85,
        baseAlpha:
          kind === "orb"
            ? 0.14 + rand() * 0.22
            : kind === "feather"
              ? 0.22 + rand() * 0.24
              : 0.28 + rand() * 0.48,
      });
    }

    return items;
  }

  /**
   * Generates subtle breathing golden Jacob's Ladder light rungs along outer lanes.
   */
  export function generateRungLayout(seed: number = DEFAULT_SEED + 19): readonly RungSeed[] {
    const rand = createMulberry32(seed);
    const rungs: RungSeed[] = [];
    const count = 12;

    for (let i = 0; i < count; i++) {
      const isRight = i < 7;
      const normY = isRight ? 0.12 + (i / 6) * 0.76 : 0.16 + ((i - 7) / 4) * 0.68;
      const normX = isRight ? 0.88 + (rand() - 0.5) * 0.04 : 0.1 + (rand() - 0.5) * 0.04;

      rungs.push({
        side: isRight ? "right" : "left",
        normX,
        normY,
        halfWidth: isRight ? 18 + rand() * 14 : 12 + rand() * 10,
        phase: rand() * Math.PI * 2,
        baseAlpha: isRight ? 0.18 + rand() * 0.14 : 0.13 + rand() * 0.1,
      });
    }

    return rungs;
  }

  /**
   * Generates deterministic full-canvas seeds for stepped 6fps Dreamcore sparkles,
   * hollow prism diamonds, and luminous Bayer dither squares.
   */
  export function generateDreamcoreSeeds(
    seed: number = DEFAULT_SEED + 97,
  ): readonly DreamMotifSeed[] {
    const rand = createMulberry32(seed);
    const seeds: DreamMotifSeed[] = [];
    const total = 26;

    for (let i = 0; i < total; i++) {
      const kind: DreamMotifSeed["kind"] =
        i < 12 ? "sparkle" : i < 20 ? "diamond" : "dither";
      seeds.push({
        kind,
        normX: 0.03 + rand() * 0.94,
        normY: 0.04 + rand() * 0.92,
        size: kind === "sparkle" ? 5 + rand() * 6 : kind === "diamond" ? 8 + rand() * 8 : 5 + rand() * 5,
        phase: rand() * Math.PI * 2,
        spinDir: i % 2 === 0 ? 1 : -1,
        baseAlpha: kind === "sparkle" ? 0.44 + rand() * 0.32 : 0.3 + rand() * 0.28,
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

  function buildOrbGraphic(radius: number): Graphics {
    const g = new Graphics();
    g.circle(0, 0, radius).stroke({ color: 0xffffff, width: 1.15, alpha: 0.72 });
    g.circle(-radius * 0.28, -radius * 0.28, radius * 0.22).fill({ color: 0xffffff, alpha: 0.55 });
    return g;
  }

  function buildFeatherGraphic(size: number): Graphics {
    const g = new Graphics();
    g.moveTo(0, -size)
      .quadraticCurveTo(size * 0.55, 0, 0, size)
      .quadraticCurveTo(-size * 0.55, 0, 0, -size)
      .fill({ color: 0xffffff, alpha: 0.75 });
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

  function buildDitherSquareGraphic(size: number): Graphics {
    const g = new Graphics();
    g.rect(-size * 0.5, -size * 0.5, size, size).fill({ color: 0xffffff });
    return g;
  }

  function buildLivingEye(config: {
    readonly winged: boolean;
    readonly normX: number;
    readonly normY: number;
    readonly scale: number;
    readonly blinkPeriod: number;
    readonly blinkOffset: number;
  }): LivingEyeNode {
    const root = new Container({ label: config.winged ? "seraph-eye" : "watcher-eye" });
    let wings: Graphics | null = null;

    if (config.winged) {
      wings = new Graphics();
      const wingAngles = [-0.88, -0.34, 0.24, Math.PI - 0.24, Math.PI + 0.34, Math.PI + 0.88];
      const wingLengths = [36, 46, 34, 34, 46, 36];
      for (let i = 0; i < wingAngles.length; i++) {
        const angle = wingAngles[i] ?? 0;
        const len = wingLengths[i] ?? 36;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const perpX = -sinA;
        const perpY = cosA;
        const baseX = cosA * 14;
        const baseY = sinA * 14;
        const midX = cosA * (14 + len * 0.52);
        const midY = sinA * (14 + len * 0.52);
        const tipX = cosA * (14 + len);
        const tipY = sinA * (14 + len);
        const halfSpread = 4.8 + (i === 1 || i === 4 ? 1.8 : 0);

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
          .stroke({ color: 0xffffff, width: 1.25, alpha: 0.84 });
      }
      root.addChild(wings);
    }

    const lidGroup = new Container({ label: "eye-lid" });
    const eyeOutline = new Graphics();
    eyeOutline
      .moveTo(-18, 0)
      .quadraticCurveTo(0, -11.5, 18, 0)
      .quadraticCurveTo(0, 11.5, -18, 0)
      .stroke({ color: 0xffffff, width: 1.45 });

    const iris = new Graphics();
    iris.circle(0, 0, 6.2).stroke({ color: 0xffffff, width: 1.25, alpha: 0.92 });

    const pupil = new Graphics();
    pupil.poly([0, -3.5, 2.4, 0, 0, 3.5, -2.4, 0]).fill({ color: 0xffffff });

    lidGroup.addChild(eyeOutline, iris, pupil);
    root.addChild(lidGroup);

    return {
      root,
      wings,
      lidGroup,
      eyeOutline,
      iris,
      pupil,
      normX: config.normX,
      normY: config.normY,
      scale: config.scale,
      blinkPeriod: config.blinkPeriod,
      blinkOffset: config.blinkOffset,
      maxRx: 4.2,
      maxRy: 2.3,
    };
  }

  function buildOrbitalSoundRing(): {
    readonly root: Container;
    readonly outerArc: Graphics;
    readonly innerArc: Graphics;
  } {
    const root = new Container({ label: "orbital-sound-ring" });
    const outerArc = new Graphics();
    const innerArc = new Graphics();

    outerArc.arc(0, 0, 42, 0.15, Math.PI * 0.95).stroke({ color: 0xffffff, width: 1.25, alpha: 0.76 });
    outerArc.arc(0, 0, 42, Math.PI * 1.15, Math.PI * 1.85).stroke({ color: 0xffffff, width: 1.25, alpha: 0.52 });

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      outerArc
        .moveTo(Math.cos(a) * 46, Math.sin(a) * 46)
        .lineTo(Math.cos(a) * 51, Math.sin(a) * 51)
        .stroke({ color: 0xffffff, width: 1, alpha: 0.52 });
    }

    innerArc.arc(0, 0, 28, 0.4, Math.PI * 1.45).stroke({ color: 0xffffff, width: 1.1, alpha: 0.78 });
    innerArc.arc(0, 0, 15, -0.2, Math.PI * 1.15).stroke({ color: 0xffffff, width: 1, alpha: 0.62 });

    root.addChild(outerArc, innerArc);
    return { root, outerArc, innerArc };
  }

  /**
   * Creates the pooled living-organism motifs layer with zero per-frame heap allocations:
   * full-canvas fireflies/sparkles/prism orbs/feathers, 3 blinking gaze-tracking eyes,
   * 6.5s cathedral rain ripples, rotating Tokyo-Night sound ring, Dreamcore 6fps layer,
   * and an interactive pointer stardust trail ring buffer.
   */
  export function createLayer(
    width: number,
    height: number,
    seed: number = DEFAULT_SEED,
    options?: { readonly moteCount?: number; readonly trailCapacity?: number },
  ): MotifsLayer {
    let viewW = Math.max(1, width);
    let viewH = Math.max(1, height);

    const container = new Container({ label: "motifs-layer" });
    const ambientContainer = new Container({ label: "ambient-living-motifs" });
    const motesGroup = new Container({ label: "living-motes" });
    const rungsRipplesGroup = new Container({ label: "rungs-and-ripples" });
    const presenceGroup = new Container({ label: "living-presence" });
    ambientContainer.addChild(motesGroup, rungsRipplesGroup, presenceGroup);
    const dreamcoreContainer = new Container({ label: "dreamcore-motifs" });
    const shootingStarsContainer = new Container({ label: "shooting-stars" });
    const trailContainer = new Container({ label: "pointer-stardust-trail" });
    dreamcoreContainer.visible = false;
    container.addChild(ambientContainer, dreamcoreContainer, shootingStarsContainer, trailContainer);

    // 1. Full-canvas living particles (fireflies, 4-pt sparkles, prism orbs, angel feathers).
    const requestedMotes = options?.moteCount ?? DEFAULT_MOTE_COUNT;
    const moteSeeds = generateMoteLayout(requestedMotes, seed);
    const motes: PooledMote[] = new Array<PooledMote>(moteSeeds.length);
    for (let i = 0; i < moteSeeds.length; i++) {
      const item = moteSeeds[i]!;
      let g: Graphics;
      if (item.kind === "firefly") {
        g = new Graphics();
        g.circle(0, 0, item.radius).fill({ color: 0xffffff });
      } else if (item.kind === "sparkle") {
        g = buildSparkleGraphic(item.radius);
      } else if (item.kind === "orb") {
        g = buildOrbGraphic(item.radius);
      } else {
        g = buildFeatherGraphic(item.radius);
      }
      motesGroup.addChild(g);
      motes[i] = { graphic: g, seed: item };
    }

    // 2. Breathing vertical Jacob's Ladder light rungs.
    const rungSeeds = generateRungLayout(seed + 19);
    const rungs: PooledRung[] = new Array<PooledRung>(rungSeeds.length);
    for (let i = 0; i < rungSeeds.length; i++) {
      const item = rungSeeds[i]!;
      const g = new Graphics();
      g.rect(-item.halfWidth, -0.8, item.halfWidth * 2, 1.6).fill({ color: 0xffffff });
      rungsRipplesGroup.addChild(g);
      rungs[i] = { graphic: g, seed: item };
    }

    // 3. Cathedral rain ripples (6.5s convolution reverb wave-field rings).
    const rand = createMulberry32(seed + 313);
    const ripples: PooledRipple[] = new Array<PooledRipple>(RIPPLE_POOL_SIZE);
    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      const g = new Graphics();
      g.circle(0, 0, 56).stroke({ color: 0xffffff, width: 1.2, alpha: 0.72 });
      rungsRipplesGroup.addChild(g);
      ripples[i] = {
        graphic: g,
        normX: 0.14 + rand() * 0.72,
        normY: 0.16 + rand() * 0.68,
        phaseOffset: (i / RIPPLE_POOL_SIZE) * 6.5,
        periodSec: 6.5 + (i % 2) * 1.4,
      };
    }

    // 4. Three living gaze-tracking, autonomously blinking eyes (conscious presence!).
    const livingEyes: LivingEyeNode[] = [
      buildLivingEye({ winged: true, normX: 0.87, normY: 0.19, scale: 1.0, blinkPeriod: 6.4, blinkOffset: 1.1 }),
      buildLivingEye({ winged: false, normX: 0.12, normY: 0.34, scale: 0.78, blinkPeriod: 7.9, blinkOffset: 3.4 }),
      buildLivingEye({ winged: false, normX: 0.86, normY: 0.76, scale: 0.72, blinkPeriod: 5.7, blinkOffset: 4.8 }),
    ];
    for (const eye of livingEyes) {
      presenceGroup.addChild(eye.root);
    }

    // 5. Rotating Tokyo-Night orbital sound ring.
    const soundRing = buildOrbitalSoundRing();
    presenceGroup.addChild(soundRing.root);

    // 6. Stepped 6fps Dreamcore sublayer.
    const dreamSeeds = generateDreamcoreSeeds(seed + 97);
    const dreamMotifs: PooledDreamMotif[] = new Array<PooledDreamMotif>(dreamSeeds.length);
    for (let i = 0; i < dreamSeeds.length; i++) {
      const item = dreamSeeds[i]!;
      const g =
        item.kind === "sparkle"
          ? buildSparkleGraphic(item.size)
          : item.kind === "diamond"
            ? buildPrismDiamondGraphic(item.size)
            : buildDitherSquareGraphic(item.size);
      dreamcoreContainer.addChild(g);
      dreamMotifs[i] = { graphic: g, seed: item };
    }

    // 7. Interactive pointer stardust ring buffer (fixed capacity, zero per-frame allocations).
    const trailCapacity = Math.max(8, options?.trailCapacity ?? TRAIL_POOL_SIZE);
    const trailPool: PooledTrailSpark[] = new Array<PooledTrailSpark>(trailCapacity);
    for (let i = 0; i < trailCapacity; i++) {
      const g = buildSparkleGraphic(3.6 + (i % 3) * 1.1);
      g.visible = false;
      trailContainer.addChild(g);
      trailPool[i] = { graphic: g, x: 0, y: 0, vy: -14, age: 1, life: 1, active: false };
    }
    let trailCursor = 0;
    let lastEmitPtrX = 0;
    let lastEmitPtrY = 0;
    let trailCooldown = 0;

    // 8. Pooled luminous shooting stars streaking periodically & softly on stratum transitions.
    const starRand = createMulberry32(seed + 709);
    const shootingStars: PooledShootingStar[] = new Array<PooledShootingStar>(SHOOTING_STAR_POOL_SIZE);
    for (let i = 0; i < SHOOTING_STAR_POOL_SIZE; i++) {
      const g = buildShootingStarGraphic();
      g.visible = false;
      shootingStarsContainer.addChild(g);
      shootingStars[i] = {
        graphic: g,
        startX: 0,
        startY: 0,
        vx: 420,
        vy: 180,
        angle: 0.4,
        age: 1,
        life: 1,
        active: false,
      };
    }
    let shootingCursor = 0;
    let nextStarCooldown = 2.6;
    let lastScrollValue = 0;
    let smoothScrollVel = 0;
    let lastStratumBand = 0;

    const launchShootingStar = (fromRight = false): void => {
      const star = shootingStars[shootingCursor]!;
      shootingCursor = (shootingCursor + 1) % shootingStars.length;
      const dirX = fromRight ? -1 : 1;
      star.startX = fromRight
        ? viewW * (0.64 + starRand() * 0.3)
        : viewW * (0.06 + starRand() * 0.38);
      star.startY = viewH * (0.06 + starRand() * 0.36);
      const distX = (280 + starRand() * 240) * dirX;
      const distY = 120 + starRand() * 140;
      star.vx = distX;
      star.vy = distY;
      star.angle = Math.atan2(distY, distX);
      star.age = 0;
      star.life = 1.05 + starRand() * 0.45;
      star.active = true;
      star.graphic.visible = true;
      star.graphic.rotation = star.angle;
      const sc = 0.72 + starRand() * 0.52;
      star.graphic.scale.set(sc, sc);
    };

    let smoothGazeX = 0;
    let smoothGazeY = 0;
    let lastQuantizedTime = -1;
    let lastStarColor = -1;
    let lastPrismColor = -1;
    let lastScrollQuantized = -1;
    let forceDreamRefresh = true;

    return {
      container,
      moteCount: motes.length,
      trailCapacity,
      resize(nextWidth: number, nextHeight: number) {
        viewW = Math.max(1, nextWidth);
        viewH = Math.max(1, nextHeight);
        forceDreamRefresh = true;
      },
      update(
        dt: number,
        time: number,
        scroll: number,
        pointerX: number,
        pointerY: number,
        palette: MotifsPaletteState,
      ) {
        const safeDt = dt > 0 && dt < 0.25 ? dt : 0.016;
        const clampedScroll = scroll < 0 ? 0 : scroll > 1 ? 1 : scroll;
        const ptrX = pointerX < -1 ? -1 : pointerX > 1 ? 1 : pointerX;
        const ptrY = pointerY < -1 ? -1 : pointerY > 1 ? 1 : pointerY;
        const breath = palette.breath < 0 ? 0 : palette.breath > 1 ? 1 : palette.breath;
        const pulse = palette.pulse < 0 ? 0 : palette.pulse > 1 ? 1 : palette.pulse;
        const themeAlphaScale = palette.isLightTheme ? 0.66 : 1.0;

        // Smooth damped conscious gaze tracking & scroll velocity impulse.
        const gazeFactor = 1 - Math.exp(-safeDt * 3.2);
        smoothGazeX += (ptrX - smoothGazeX) * gazeFactor;
        smoothGazeY += (ptrY - smoothGazeY) * gazeFactor;

        const rawScrollVel = (clampedScroll - lastScrollValue) / safeDt;
        lastScrollValue = clampedScroll;
        const clampedVel = Math.max(-2.5, Math.min(2.5, rawScrollVel));
        smoothScrollVel += (clampedVel - smoothScrollVel) * (1 - Math.exp(-safeDt * 5.0));

        // 1. Update full-canvas living fireflies, sparkles, prism orbs & falling feathers.
        const driftSpan = viewH * 0.28;
        const scrollBoostAlpha = 1 + Math.min(0.32, Math.abs(smoothScrollVel) * 0.25);
        for (let i = 0; i < motes.length; i++) {
          const entry = motes[i]!;
          const s = entry.seed;
          const g = entry.graphic;

          const dir = s.kind === "feather" ? 1 : -1;
          const verticalFlow = time * s.speed * 7.8 * dir + (breath - 0.5) * 9.0 * s.parallax;
          const rawY =
            s.normY * viewH +
            verticalFlow -
            clampedScroll * driftSpan * s.parallax -
            smoothScrollVel * 18.0 * s.parallax;
          const wrappedY = ((rawY % viewH) + viewH) % viewH;
          const gentleSway =
            Math.sin(time * s.speed * 0.65 + s.phase) * (s.kind === "feather" ? 11 : 4.2);
          const xPos = s.normX * viewW + gentleSway + smoothGazeX * 8.0 * s.parallax;

          const twinkle = 0.44 + 0.56 * Math.sin(time * s.speed * 1.65 + s.phase);
          const pulseScale = 0.86 + 0.3 * breath + 0.14 * pulse;
          g.x = xPos;
          g.y = wrappedY + smoothGazeY * 5.0 * s.parallax;
          g.scale.set(
            s.kind === "feather" ? pulseScale * Math.cos(time * 0.9 + s.phase) : pulseScale,
            pulseScale,
          );
          g.alpha = Math.min(1, s.baseAlpha * twinkle * (0.82 + 0.22 * breath) * scrollBoostAlpha * themeAlphaScale);
          g.tint = s.kind === "orb" ? palette.prismColor : palette.starColor;
        }

        // 1b. Update periodic & scroll-stratum shooting stars.
        const currentBand = Math.floor(clampedScroll * 6);
        nextStarCooldown -= safeDt;
        if (currentBand !== lastStratumBand) {
          lastStratumBand = currentBand;
          launchShootingStar(currentBand % 2 === 1);
          nextStarCooldown = Math.max(nextStarCooldown, 3.2);
        } else if (nextStarCooldown <= 0) {
          launchShootingStar(starRand() > 0.5);
          nextStarCooldown = 4.6 + starRand() * 3.4;
        }
        for (let i = 0; i < shootingStars.length; i++) {
          const st = shootingStars[i]!;
          if (!st.active) continue;
          st.age += safeDt;
          if (st.age >= st.life) {
            st.active = false;
            st.graphic.visible = false;
            continue;
          }
          const env = computeShootingStarEnvelope(st.age / st.life);
          st.graphic.x = st.startX + st.vx * env.eased;
          st.graphic.y = st.startY + st.vy * env.eased;
          st.graphic.alpha = env.alpha * 0.78 * themeAlphaScale;
          st.graphic.tint = i % 2 === 0 ? palette.starColor : palette.prismColor;
        }

        // 2. Vertical breathing Jacob's Ladder light rungs.
        const rungBoost = 0.65 + 0.45 * clampedScroll + 0.2 * pulse;
        for (let i = 0; i < rungs.length; i++) {
          const entry = rungs[i]!;
          const s = entry.seed;
          const g = entry.graphic;

          const rawY = s.normY * viewH - clampedScroll * viewH * 0.14 - breath * 6.0;
          const wrappedY = ((rawY % viewH) + viewH) % viewH;
          const rungPulse = 0.72 + 0.28 * Math.sin(time * 0.72 + s.phase);

          g.x = s.normX * viewW + smoothGazeX * 4.0;
          g.y = wrappedY;
          g.alpha = s.baseAlpha * rungPulse * rungBoost * themeAlphaScale;
          g.scale.set(0.92 + 0.14 * breath, 1);
          g.tint = palette.starColor;
        }

        // 3. Cathedral rain ripples (6.5s quiet harmonic wave-field rings).
        for (let i = 0; i < ripples.length; i++) {
          const r = ripples[i]!;
          const progress = (((time + r.phaseOffset) % r.periodSec) + r.periodSec) % r.periodSec / r.periodSec;
          const eased = 1 - (1 - progress) * (1 - progress);
          r.graphic.x = r.normX * viewW;
          r.graphic.y = r.normY * viewH;
          r.graphic.scale.set(0.18 + eased * 1.45, 0.18 + eased * 1.45);
          r.graphic.alpha = Math.sin(progress * Math.PI) * 0.16 * themeAlphaScale;
          r.graphic.tint = i % 2 === 0 ? palette.prismColor : palette.starColor;
        }

        // 4. Living blinking eyes softly watching the visitor.
        const showOuterWatchers = viewW >= 640;
        for (let i = 0; i < livingEyes.length; i++) {
          const eye = livingEyes[i]!;
          eye.root.visible = i === 0 || showOuterWatchers;
          if (!eye.root.visible) continue;

          const responsiveScale = (viewW >= 1200 ? 1.0 : viewW >= 640 ? 0.82 : 0.65) * eye.scale;
          const breathLift = (breath - 0.5) * -9.0;
          eye.root.x = (i === 0 && !showOuterWatchers ? 0.84 : eye.normX) * viewW + smoothGazeX * 5.0;
          eye.root.y = eye.normY * viewH + breathLift + smoothGazeY * 3.5;
          eye.root.scale.set(responsiveScale, responsiveScale);

          const blinkY = computeBlinkScale(time, eye.blinkPeriod, eye.blinkOffset);
          eye.lidGroup.scale.set(1, blinkY);

          const gaze = clampGazeOffset(smoothGazeX, smoothGazeY, eye.maxRx, eye.maxRy);
          eye.iris.x = gaze.x * 0.55;
          eye.iris.y = gaze.y * 0.55;
          eye.pupil.x = gaze.x;
          eye.pupil.y = gaze.y;

          if (eye.wings) {
            eye.wings.rotation = Math.sin(time * 0.65) * 0.055;
            eye.wings.tint = palette.prismColor;
          }
          eye.eyeOutline.tint = palette.starColor;
          eye.iris.tint = palette.prismColor;
          eye.pupil.tint = palette.starColor;
          eye.root.alpha = (0.48 + 0.18 * breath + 0.1 * pulse) * themeAlphaScale;
        }

        // 5. Glacial orbital Tokyo-Night sound ring in lower-left horizon.
        soundRing.root.visible = viewW >= 720;
        if (soundRing.root.visible) {
          const ringScale = viewW >= 1200 ? 1.0 : 0.78;
          soundRing.root.x = viewW * 0.12 + smoothGazeX * 4.0;
          soundRing.root.y = viewH * 0.82 + (breath - 0.5) * -7.0;
          soundRing.root.scale.set(ringScale * (0.98 + 0.04 * breath), ringScale * (0.98 + 0.04 * breath));
          soundRing.outerArc.rotation = time * 0.14;
          soundRing.innerArc.rotation = -time * 0.22;
          soundRing.outerArc.tint = palette.prismColor;
          soundRing.innerArc.tint = palette.starColor;
          soundRing.root.alpha = (0.36 + 0.16 * breath) * themeAlphaScale;
        }

        // 6. Interactive pointer stardust trail (emit gentle rising sparkles on movement).
        trailCooldown = Math.max(0, trailCooldown - safeDt);
        const moveDist = Math.hypot(ptrX - lastEmitPtrX, ptrY - lastEmitPtrY);
        if (moveDist > 0.018 && trailCooldown <= 0) {
          const spark = trailPool[trailCursor]!;
          trailCursor = (trailCursor + 1) % trailPool.length;
          spark.x = (ptrX * 0.5 + 0.5) * viewW + ((trailCursor % 5) - 2) * 4.5;
          spark.y = (ptrY * 0.5 + 0.5) * viewH + ((trailCursor % 3) - 1) * 4.5;
          spark.vy = -(16 + (trailCursor % 4) * 5);
          spark.age = 0;
          spark.life = 0.95 + (trailCursor % 3) * 0.25;
          spark.active = true;
          spark.graphic.visible = true;
          spark.graphic.tint = trailCursor % 2 === 0 ? palette.starColor : palette.prismColor;
          lastEmitPtrX = ptrX;
          lastEmitPtrY = ptrY;
          trailCooldown = 0.045;
        }

        for (let i = 0; i < trailPool.length; i++) {
          const sp = trailPool[i]!;
          if (!sp.active) continue;
          sp.age += safeDt;
          if (sp.age >= sp.life) {
            sp.active = false;
            sp.graphic.visible = false;
            continue;
          }
          const tNorm = sp.age / sp.life;
          sp.y += sp.vy * safeDt;
          sp.graphic.x = sp.x;
          sp.graphic.y = sp.y;
          const s = (1 - tNorm * 0.55) * (0.85 + 0.25 * Math.sin(tNorm * Math.PI));
          sp.graphic.scale.set(s, s);
          sp.graphic.alpha = Math.sin((1 - tNorm) * Math.PI * 0.5) * 0.68 * themeAlphaScale;
        }

        // 7. Dreamcore 6fps stepped shimmer sublayer.
        const mix = palette.dreamcoreMix;
        if (mix <= 0.05) {
          dreamcoreContainer.visible = false;
          dreamcoreContainer.alpha = 0;
          return;
        }

        dreamcoreContainer.visible = true;
        const normalizedFade = (mix - 0.05) / 0.95;
        dreamcoreContainer.alpha =
          (normalizedFade > 1 ? 1 : normalizedFade) * (palette.isLightTheme ? 0.72 : 0.92);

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

        for (let i = 0; i < dreamMotifs.length; i++) {
          const entry = dreamMotifs[i]!;
          const s = entry.seed;
          const g = entry.graphic;

          const rawY = s.normY * viewH - clampedScroll * viewH * 0.11;
          const wrappedY = ((rawY % viewH) + viewH) % viewH;
          const stepOsc = Math.sin(steppedTime * 2.1 + s.phase);

          g.x = s.normX * viewW + smoothGazeX * 6.5;
          g.y = wrappedY + stepOsc * 3.0;
          g.rotation = s.kind === "diamond" ? steppedTime * 0.24 * s.spinDir + s.phase : 0;
          const scalePulse = 0.8 + 0.34 * (0.5 + 0.5 * stepOsc);
          g.scale.set(scalePulse, scalePulse);
          g.alpha = s.baseAlpha * (0.64 + 0.36 * (0.5 + 0.5 * stepOsc));
          g.tint = s.kind === "sparkle" ? palette.starColor : palette.prismColor;
        }
      },
      destroy() {
        container.destroy({ children: true });
      },
    };
  }
}
