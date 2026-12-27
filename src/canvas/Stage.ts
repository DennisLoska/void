import { Application } from "pixi.js";
import type { Ticker } from "pixi.js";
import { Logger } from "../core/Logger";
import { Atmosphere } from "../domain/Atmosphere";
import { Motifs } from "./Motifs";
import { Shaders } from "./Shaders";

export namespace Stage {
  const log = Logger.scope("stage");

  const STATS_INTERVAL_MS = 1500;
  const RESIZE_DEBOUNCE_MS = 120;
  const PALETTE_EASE_RATE = 4.5;
  const MAX_DPR = 1.5;

  export interface MountOptions {
    readonly container: HTMLElement;
    readonly initial: Atmosphere.State;
    readonly onStats?: (stats: Atmosphere.StageStats) => void;
  }

  interface MutableRgb {
    0: number;
    1: number;
    2: number;
  }

  interface InterpolatedAtmosphere {
    readonly bg: [number, number, number];
    readonly mid: [number, number, number];
    readonly accent: [number, number, number];
    readonly prism: [number, number, number];
    starColor: number;
    prismColor: number;
    dreamcoreMix: number;
    scroll: number;
    pointerX: number;
    pointerY: number;
  }

  function nowMs(): number {
    return typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now()
      : Date.now();
  }

  function clamp01(value: number): number {
    if (!Number.isFinite(value)) return 0;
    return value < 0 ? 0 : value > 1 ? 1 : value;
  }

  function clampSigned(value: number): number {
    if (!Number.isFinite(value)) return 0;
    return value < -1 ? -1 : value > 1 ? 1 : value;
  }

  function easeRgb(current: MutableRgb, target: Atmosphere.RgbTuple, factor: number): void {
    current[0] += (target[0] - current[0]) * factor;
    current[1] += (target[1] - current[1]) * factor;
    current[2] += (target[2] - current[2]) * factor;
  }

  function easeHexColor(current: number, target: number, factor: number): number {
    const cr = (current >>> 16) & 0xff;
    const cg = (current >>> 8) & 0xff;
    const cb = current & 0xff;
    const tr = (target >>> 16) & 0xff;
    const tg = (target >>> 8) & 0xff;
    const tb = target & 0xff;
    const nr = Math.round(cr + (tr - cr) * factor);
    const ng = Math.round(cg + (tg - cg) * factor);
    const nb = Math.round(cb + (tb - cb) * factor);
    return ((nr & 0xff) << 16) | ((ng & 0xff) << 8) | (nb & 0xff);
  }

  function rgbToCss(rgb: readonly [number, number, number], alpha = 1): string {
    const r = Math.round(clamp01(rgb[0]) * 255);
    const g = Math.round(clamp01(rgb[1]) * 255);
    const b = Math.round(clamp01(rgb[2]) * 255);
    return alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
  }

  function hexToCss(hex: number, alpha: number): string {
    const r = (hex >>> 16) & 0xff;
    const g = (hex >>> 8) & 0xff;
    const b = hex & 0xff;
    return `rgba(${r}, ${g}, ${b}, ${clamp01(alpha).toFixed(3)})`;
  }

  function measureContainer(container: HTMLElement): { width: number; height: number } {
    const fallbackW = typeof window !== "undefined" && window.innerWidth > 0 ? window.innerWidth : 1280;
    const fallbackH = typeof window !== "undefined" && window.innerHeight > 0 ? window.innerHeight : 720;
    const width = container.clientWidth > 0 ? container.clientWidth : fallbackW;
    const height = container.clientHeight > 0 ? container.clientHeight : fallbackH;
    return { width: Math.max(1, Math.floor(width)), height: Math.max(1, Math.floor(height)) };
  }

  function styleCanvasElement(canvas: HTMLCanvasElement): void {
    if (!canvas.style) return;
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.pointerEvents = "none";
  }

  function createInitialInterpolated(palette: Atmosphere.ShaderPalette): InterpolatedAtmosphere {
    return {
      bg: [palette.bg[0], palette.bg[1], palette.bg[2]],
      mid: [palette.mid[0], palette.mid[1], palette.mid[2]],
      accent: [palette.accent[0], palette.accent[1], palette.accent[2]],
      prism: [palette.prism[0], palette.prism[1], palette.prism[2]],
      starColor: palette.starColor,
      prismColor: palette.prismColor,
      dreamcoreMix: palette.dreamcoreMix,
      scroll: 0,
      pointerX: 0,
      pointerY: 0,
    };
  }

  function stepInterpolation(
    current: InterpolatedAtmosphere,
    targetPalette: Atmosphere.ShaderPalette,
    targetScroll: number,
    targetPtrX: number,
    targetPtrY: number,
    dtSec: number,
    snap: boolean,
  ): void {
    const factor = snap ? 1 : 1 - Math.exp(-Math.min(Math.max(dtSec, 0), 0.1) * PALETTE_EASE_RATE);
    easeRgb(current.bg, targetPalette.bg, factor);
    easeRgb(current.mid, targetPalette.mid, factor);
    easeRgb(current.accent, targetPalette.accent, factor);
    easeRgb(current.prism, targetPalette.prism, factor);
    current.starColor = snap
      ? targetPalette.starColor
      : easeHexColor(current.starColor, targetPalette.starColor, factor);
    current.prismColor = snap
      ? targetPalette.prismColor
      : easeHexColor(current.prismColor, targetPalette.prismColor, factor);
    current.dreamcoreMix += (targetPalette.dreamcoreMix - current.dreamcoreMix) * factor;
    current.scroll += (targetScroll - current.scroll) * factor;
    current.pointerX += (targetPtrX - current.pointerX) * factor;
    current.pointerY += (targetPtrY - current.pointerY) * factor;
  }

  function detectWebGlVersion(app: Application): "webgl2" | "webgl" {
    const renderer = app.renderer as unknown as {
      context?: { webGLVersion?: number };
      gl?: WebGLRenderingContext | WebGL2RenderingContext;
    };
    if (renderer.context?.webGLVersion === 2) {
      return "webgl2";
    }
    if (typeof WebGL2RenderingContext !== "undefined" && renderer.gl instanceof WebGL2RenderingContext) {
      return "webgl2";
    }
    return "webgl";
  }

  function hasWebGlEnvironment(): boolean {
    return typeof window !== "undefined" && typeof document !== "undefined";
  }

  function mountCanvasFallback(options: MountOptions, reason: string): Atmosphere.StageController {
    log.info("Using 2D atmospheric canvas fallback", { reason });

    let state: Atmosphere.State = options.initial;
    let targetPalette = Atmosphere.resolvePalette(state);
    const current = createInitialInterpolated(targetPalette);
    let targetScroll = 0;
    let targetPtrX = 0;
    let targetPtrY = 0;
    let elapsedSec = 0;
    let disposed = false;
    let rafId: number | null = null;
    let lastFrameTs = nowMs();
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;

    // Rolling frame telemetry (zero per-frame allocations).
    let statsWindowStart = nowMs();
    let frameCount = 0;
    let frameCostSum = 0;
    let frameCostMax = 0;

    let canvas: HTMLCanvasElement | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let dims = measureContainer(options.container);
    const motes = Motifs.generateMoteLayout(Motifs.DEFAULT_MOTE_COUNT);

    if (typeof document !== "undefined" && typeof document.createElement === "function") {
      try {
        canvas = document.createElement("canvas");
        styleCanvasElement(canvas);
        if (typeof options.container.appendChild === "function") {
          options.container.appendChild(canvas);
        }
        ctx = typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
      } catch {
        canvas = null;
        ctx = null;
      }
    }

    const syncCanvasDimensions = (): void => {
      dims = measureContainer(options.container);
      if (!canvas) return;
      const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, MAX_DPR);
      canvas.width = Math.max(1, Math.floor(dims.width * dpr));
      canvas.height = Math.max(1, Math.floor(dims.height * dpr));
      if (ctx && typeof ctx.setTransform === "function") {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    const isHidden = (): boolean =>
      typeof document !== "undefined" && document.visibilityState === "hidden";

    const shouldPause = (): boolean => disposed || state.reducedMotion || isHidden();

    let latestStats: Atmosphere.StageStats = {
      loaded: true,
      renderer: "canvas-fallback",
      fps: 0,
      avgFrameMs: 0,
      maxFrameMs: 0,
      paused: shouldPause(),
    };

    const emitStats = (force: boolean): void => {
      const now = nowMs();
      const windowMs = now - statsWindowStart;
      if (!force && windowMs < STATS_INTERVAL_MS) return;

      const paused = shouldPause();
      const fps = !paused && windowMs > 0 && frameCount > 0 ? (frameCount * 1000) / windowMs : 0;
      const avgFrameMs = frameCount > 0 ? frameCostSum / frameCount : 0;

      latestStats = {
        loaded: true,
        renderer: "canvas-fallback",
        fps: Math.round(fps * 10) / 10,
        avgFrameMs: Math.round(avgFrameMs * 100) / 100,
        maxFrameMs: Math.round(frameCostMax * 100) / 100,
        paused,
      };

      statsWindowStart = now;
      frameCount = 0;
      frameCostSum = 0;
      frameCostMax = 0;
      options.onStats?.(latestStats);
    };

    const drawFrame = (): void => {
      if (!ctx) return;
      const w = dims.width;
      const h = dims.height;

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, rgbToCss(current.bg));
      grad.addColorStop(1, rgbToCss(current.mid));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle Jacob's Ladder light column along outer-right margin.
      const columnX = w * (0.74 - 0.02 * current.pointerX);
      const colGrad = ctx.createRadialGradient(columnX, h * 0.48, 4, columnX, h * 0.48, Math.max(w * 0.24, 120));
      const ladderAlpha = (0.12 + 0.14 * current.scroll) * (state.theme === "parchment" ? 0.65 : 1);
      colGrad.addColorStop(0, rgbToCss(current.accent, ladderAlpha));
      colGrad.addColorStop(1, rgbToCss(current.accent, 0));
      ctx.fillStyle = colGrad;
      ctx.fillRect(0, 0, w, h);

      // Outer-margin deterministic starlight motes.
      const driftSpan = h * 0.16;
      const themeAlpha = state.theme === "parchment" ? 0.68 : 1;
      for (let i = 0; i < motes.length; i++) {
        const s = motes[i]!;
        const rawY = s.normY * h - current.scroll * driftSpan * s.parallax;
        const y = (((rawY % h) + h) % h) + current.pointerY * 5 * s.parallax;
        const x = s.normX * w + Math.sin(elapsedSec * s.speed * 0.5 + s.phase) * 4 + current.pointerX * 8 * s.parallax;
        const twinkle = 0.6 + 0.4 * Math.sin(elapsedSec * s.speed * 1.4 + s.phase);
        ctx.fillStyle = hexToCss(current.starColor, s.baseAlpha * twinkle * themeAlpha);
        ctx.beginPath();
        ctx.arc(x, y, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const stopLoop = (): void => {
      if (rafId !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(rafId);
      }
      rafId = null;
    };

    const tick = (ts: number): void => {
      if (shouldPause()) {
        stopLoop();
        emitStats(true);
        return;
      }

      const t0 = nowMs();
      const dtSec = Math.min(Math.max((ts - lastFrameTs) / 1000, 0), 0.1);
      lastFrameTs = ts;
      elapsedSec += dtSec;

      stepInterpolation(current, targetPalette, targetScroll, targetPtrX, targetPtrY, dtSec, false);
      drawFrame();

      const cost = nowMs() - t0;
      frameCount += 1;
      frameCostSum += cost;
      if (cost > frameCostMax) frameCostMax = cost;
      emitStats(false);

      if (typeof requestAnimationFrame === "function") {
        rafId = requestAnimationFrame(tick);
      }
    };

    const startLoopIfAllowed = (): void => {
      if (shouldPause()) {
        stopLoop();
        emitStats(true);
        return;
      }
      if (rafId === null && typeof requestAnimationFrame === "function") {
        lastFrameTs = nowMs();
        rafId = requestAnimationFrame(tick);
      }
    };

    const renderStaticFrame = (): void => {
      stepInterpolation(current, targetPalette, targetScroll, targetPtrX, targetPtrY, 0, true);
      drawFrame();
    };

    const onResize = (): void => {
      if (disposed) return;
      if (resizeTimer !== null) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resizeTimer = null;
        if (disposed) return;
        syncCanvasDimensions();
        if (state.reducedMotion) {
          renderStaticFrame();
        }
      }, RESIZE_DEBOUNCE_MS);
    };

    const onVisibilityChange = (): void => {
      if (disposed) return;
      if (shouldPause()) {
        stopLoop();
        emitStats(true);
      } else {
        startLoopIfAllowed();
      }
    };

    if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
      window.addEventListener("resize", onResize, { passive: true });
    }
    if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
      document.addEventListener("visibilitychange", onVisibilityChange);
    }

    syncCanvasDimensions();
    renderStaticFrame();
    emitStats(true);
    startLoopIfAllowed();

    return {
      setAtmosphere(next: Atmosphere.State) {
        if (disposed) return;
        state = next;
        targetPalette = Atmosphere.resolvePalette(next);
        if (state.reducedMotion) {
          stopLoop();
          renderStaticFrame();
          emitStats(true);
        } else {
          startLoopIfAllowed();
        }
      },
      setScrollProgress(ratio: number) {
        targetScroll = clamp01(ratio);
        if (!disposed && state.reducedMotion) {
          renderStaticFrame();
        }
      },
      setPointer(normX: number, normY: number) {
        targetPtrX = clampSigned(normX);
        targetPtrY = clampSigned(normY);
      },
      getStats(): Atmosphere.StageStats {
        return latestStats;
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        stopLoop();
        if (resizeTimer !== null) {
          clearTimeout(resizeTimer);
          resizeTimer = null;
        }
        if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
          window.removeEventListener("resize", onResize);
        }
        if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
          document.removeEventListener("visibilitychange", onVisibilityChange);
        }
        if (canvas && canvas.parentNode && typeof canvas.parentNode.removeChild === "function") {
          canvas.parentNode.removeChild(canvas);
        }
        canvas = null;
        ctx = null;
        latestStats = {
          ...latestStats,
          paused: true,
        };
        log.debug("Disposed 2D fallback stage");
      },
    };
  }

  /**
   * Mounts the PixiJS v8 WebGL2 atmospheric stage into the given container element,
   * automatically falling back to a zero-error 2D canvas starfield if WebGL is unavailable.
   */
  export async function mount(options: MountOptions): Promise<Atmosphere.StageController> {
    if (!hasWebGlEnvironment()) {
      return mountCanvasFallback(options, "non-browser environment");
    }

    let app: Application | null = null;
    let quad: Shaders.AtmosphereQuad | null = null;
    let motifs: Motifs.MotifsLayer | null = null;
    const initialDims = measureContainer(options.container);
    const initialPalette = Atmosphere.resolvePalette(options.initial);

    try {
      app = new Application();
      await app.init({
        width: initialDims.width,
        height: initialDims.height,
        preference: "webgl",
        preferWebGLVersion: 2,
        antialias: false,
        powerPreference: "low-power",
        autoDensity: true,
        resolution: Math.min(window.devicePixelRatio || 1, MAX_DPR),
        backgroundAlpha: 0,
        autoStart: false,
      });

      const canvasEl = app.canvas;
      styleCanvasElement(canvasEl);
      options.container.appendChild(canvasEl);

      quad = Shaders.createAtmosphereQuad(initialDims.width, initialDims.height, initialPalette);
      motifs = Motifs.createLayer(initialDims.width, initialDims.height);
      app.stage.addChild(quad.mesh, motifs.container);
    } catch (error) {
      if (quad) {
        try {
          quad.destroy();
        } catch {
          // ignore secondary cleanup error
        }
      }
      if (motifs) {
        try {
          motifs.destroy();
        } catch {
          // ignore secondary cleanup error
        }
      }
      if (app) {
        try {
          app.destroy(true, { children: true });
        } catch {
          // ignore secondary cleanup error
        }
      }
      const message = error instanceof Error ? error.message : String(error);
      return mountCanvasFallback(options, message);
    }

    const pixiApp = app;
    const atmosphereQuad = quad;
    const motifsLayer = motifs;
    const rendererKind = detectWebGlVersion(pixiApp);
    const canvasEl = pixiApp.canvas;

    let state: Atmosphere.State = options.initial;
    let targetPalette = initialPalette;
    const current = createInitialInterpolated(initialPalette);
    let targetScroll = 0;
    let targetPtrX = 0;
    let targetPtrY = 0;
    let elapsedSec = 0;
    let disposed = false;
    let contextLost = false;
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;

    // Pre-allocated mutable state objects passed into update() to maintain zero per-frame allocations.
    const shaderParams = {
      time: 0,
      scroll: 0,
      pointerX: 0,
      pointerY: 0,
      dreamMix: initialPalette.dreamcoreMix,
      bg: current.bg,
      mid: current.mid,
      accent: current.accent,
      prism: current.prism,
    };

    const motifPalette = {
      starColor: initialPalette.starColor,
      prismColor: initialPalette.prismColor,
      dreamcoreMix: initialPalette.dreamcoreMix,
      isLightTheme: state.theme === "parchment",
    };

    // Rolling stats accumulators (zero allocations per frame).
    let statsWindowStart = nowMs();
    let frameCount = 0;
    let frameCostSum = 0;
    let frameCostMax = 0;

    const isHidden = (): boolean => document.visibilityState === "hidden";
    const shouldPause = (): boolean => disposed || contextLost || state.reducedMotion || isHidden();

    let latestStats: Atmosphere.StageStats = {
      loaded: true,
      renderer: rendererKind,
      fps: 0,
      avgFrameMs: 0,
      maxFrameMs: 0,
      paused: shouldPause(),
    };

    const emitStats = (force: boolean): void => {
      const now = nowMs();
      const windowMs = now - statsWindowStart;
      if (!force && windowMs < STATS_INTERVAL_MS) return;

      const paused = shouldPause();
      const fps = !paused && windowMs > 0 && frameCount > 0 ? (frameCount * 1000) / windowMs : 0;
      const avgFrameMs = frameCount > 0 ? frameCostSum / frameCount : 0;

      latestStats = {
        loaded: true,
        renderer: rendererKind,
        fps: Math.round(fps * 10) / 10,
        avgFrameMs: Math.round(avgFrameMs * 100) / 100,
        maxFrameMs: Math.round(frameCostMax * 100) / 100,
        paused,
      };

      statsWindowStart = now;
      frameCount = 0;
      frameCostSum = 0;
      frameCostMax = 0;
      options.onStats?.(latestStats);
    };

    const syncScene = (dtSec: number, snap: boolean): void => {
      stepInterpolation(current, targetPalette, targetScroll, targetPtrX, targetPtrY, dtSec, snap);

      shaderParams.time = elapsedSec;
      shaderParams.scroll = current.scroll;
      shaderParams.pointerX = current.pointerX;
      shaderParams.pointerY = current.pointerY;
      shaderParams.dreamMix = current.dreamcoreMix;

      motifPalette.starColor = current.starColor;
      motifPalette.prismColor = current.prismColor;
      motifPalette.dreamcoreMix = current.dreamcoreMix;
      motifPalette.isLightTheme = state.theme === "parchment";

      atmosphereQuad.update(shaderParams);
      motifsLayer.update(
        dtSec,
        elapsedSec,
        current.scroll,
        current.pointerX,
        current.pointerY,
        motifPalette,
      );
    };

    const renderSingleFrame = (snap: boolean): void => {
      if (disposed || contextLost) return;
      syncScene(0, snap);
      pixiApp.render();
    };

    const onTick = (ticker: Ticker): void => {
      if (shouldPause()) {
        pixiApp.ticker.stop();
        emitStats(true);
        return;
      }

      const t0 = nowMs();
      const dtSec = Math.min(Math.max(ticker.deltaMS / 1000, 0), 0.1);
      elapsedSec += dtSec;

      syncScene(dtSec, false);

      const cost = nowMs() - t0;
      frameCount += 1;
      frameCostSum += cost;
      if (cost > frameCostMax) frameCostMax = cost;
      emitStats(false);
    };

    const syncPlayback = (forceEmit = false): void => {
      const paused = shouldPause();
      if (paused) {
        const wasRunning = pixiApp.ticker.started;
        if (wasRunning) {
          pixiApp.ticker.stop();
        }
        if (forceEmit || wasRunning || !latestStats.paused) {
          emitStats(true);
        }
      } else {
        const wasStopped = !pixiApp.ticker.started;
        if (wasStopped) {
          statsWindowStart = nowMs();
          frameCount = 0;
          frameCostSum = 0;
          frameCostMax = 0;
          pixiApp.ticker.start();
        }
        if (forceEmit || wasStopped) {
          emitStats(true);
        }
      }
    };

    const onResize = (): void => {
      if (disposed) return;
      if (resizeTimer !== null) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resizeTimer = null;
        if (disposed) return;
        const dims = measureContainer(options.container);
        pixiApp.renderer.resize(dims.width, dims.height);
        atmosphereQuad.resize(dims.width, dims.height);
        motifsLayer.resize(dims.width, dims.height);
        if (state.reducedMotion) {
          renderSingleFrame(true);
        }
      }, RESIZE_DEBOUNCE_MS);
    };

    const onVisibilityChange = (): void => {
      if (disposed) return;
      syncPlayback();
    };

    const onContextLost = (event: Event): void => {
      event.preventDefault();
      contextLost = true;
      pixiApp.ticker.stop();
      log.warn("WebGL context lost; pausing stage cleanly");
      emitStats(true);
    };

    const onContextRestored = (): void => {
      if (disposed) return;
      contextLost = false;
      log.info("WebGL context restored");
      if (state.reducedMotion) {
        renderSingleFrame(true);
      }
      syncPlayback();
    };

    // Perform an initial verified WebGL render; if shader compilation fails, fall back cleanly.
    try {
      renderSingleFrame(true);
    } catch (error) {
      try {
        atmosphereQuad.destroy();
        motifsLayer.destroy();
        pixiApp.destroy(true, { children: true });
      } catch {
        // ignore secondary cleanup error
      }
      const message = error instanceof Error ? error.message : String(error);
      return mountCanvasFallback(options, `initial render failed: ${message}`);
    }

    pixiApp.ticker.add(onTick);
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    canvasEl.addEventListener("webglcontextlost", onContextLost);
    canvasEl.addEventListener("webglcontextrestored", onContextRestored);

    log.info("Mounted PixiJS v8 atmospheric stage", {
      renderer: rendererKind,
      theme: state.theme,
      lens: state.lens,
      reducedMotion: state.reducedMotion,
    });

    syncPlayback(true);

    return {
      setAtmosphere(next: Atmosphere.State) {
        if (disposed) return;
        state = next;
        targetPalette = Atmosphere.resolvePalette(next);
        if (state.reducedMotion) {
          const wasRunning = pixiApp.ticker.started;
          pixiApp.ticker.stop();
          renderSingleFrame(true);
          if (wasRunning || !latestStats.paused) {
            emitStats(true);
          }
        } else {
          syncPlayback(false);
        }
      },
      setScrollProgress(ratio: number) {
        targetScroll = clamp01(ratio);
        if (!disposed && state.reducedMotion) {
          renderSingleFrame(true);
        }
      },
      setPointer(normX: number, normY: number) {
        targetPtrX = clampSigned(normX);
        targetPtrY = clampSigned(normY);
      },
      getStats(): Atmosphere.StageStats {
        return latestStats;
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        if (resizeTimer !== null) {
          clearTimeout(resizeTimer);
          resizeTimer = null;
        }
        window.removeEventListener("resize", onResize);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        canvasEl.removeEventListener("webglcontextlost", onContextLost);
        canvasEl.removeEventListener("webglcontextrestored", onContextRestored);
        pixiApp.ticker.remove(onTick);
        pixiApp.ticker.stop();
        pixiApp.stage.removeChildren();
        atmosphereQuad.destroy();
        motifsLayer.destroy();
        pixiApp.destroy(true, { children: true });
        if (canvasEl.parentNode) {
          canvasEl.parentNode.removeChild(canvasEl);
        }
        latestStats = {
          ...latestStats,
          paused: true,
        };
        log.debug("Disposed PixiJS v8 stage");
      },
    };
  }
}
