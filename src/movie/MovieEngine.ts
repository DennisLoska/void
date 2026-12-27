import { Application, Texture } from "pixi.js";
import { CollageData } from "../../data/collage.data";
import { Motifs } from "../canvas/Motifs";
import { Shaders } from "../canvas/Shaders";
import { Atmosphere } from "../domain/Atmosphere";
import { LivingFilm } from "./LivingFilmSpec";

export namespace MovieEngine {
  export interface Handle {
    readonly spec: LivingFilm.LivingFilmSpec;
    readonly ready: Promise<void>;
    isContextLost(): boolean;
    seek(timeS: number): void;
    dispose(): void;
  }

  interface LoadedBackdrop {
    readonly stem: string;
    readonly texture: Texture;
    readonly bitmap: ImageBitmap;
    readonly aspect: number;
  }

  interface BoundPlate {
    readonly def: LivingFilm.FilmPlate;
    readonly el: HTMLImageElement;
  }

  interface BoundSprite {
    readonly def: LivingFilm.FilmSprite;
    readonly el: HTMLElement;
    readonly canvas?: HTMLCanvasElement;
    readonly ctx?: CanvasRenderingContext2D | null;
    frames?: ImageBitmap[];
    lastFrameIdx: number;
  }

  interface BoundVoice {
    readonly def: LivingFilm.FilmVoice;
    readonly el: HTMLElement;
    readonly liveEl?: HTMLElement;
  }

  interface BoundScatter {
    readonly act: LivingFilm.FilmAct;
    readonly el: HTMLElement;
  }

  interface BoundPathStation {
    readonly cue: LivingFilm.PathStationCue;
    readonly el: HTMLElement;
  }

  async function loadBitmapTexture(url: string): Promise<{ bitmap: ImageBitmap; texture: Texture; aspect: number }> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch texture ${url} (${res.status})`);
    const blob = await res.blob();
    const bitmap = await createImageBitmap(blob);
    try {
      const texture = Texture.from(bitmap);
      const aspect = bitmap.width / Math.max(1, bitmap.height);
      return { bitmap, texture, aspect };
    } catch (err) {
      try {
        bitmap.close();
      } catch {
        // ignore
      }
      throw err;
    }
  }

  async function decodeAnimatedWebpFrames(url: string): Promise<ImageBitmap[]> {
    const ImgDec = (globalThis as unknown as {
      ImageDecoder?: new (init: { data: ArrayBuffer; type: string }) => {
        tracks: { ready: Promise<void>; selectedTrack?: { frameCount: number } };
        decode(opts: { frameIndex: number }): Promise<{ image: VideoFrame }>;
        close(): void;
      };
    }).ImageDecoder;

    if (typeof ImgDec !== "function") {
      throw new Error(`ImageDecoder is unavailable for animated WebP ${url}`);
    }

    let decoder: {
      tracks: { ready: Promise<void>; selectedTrack?: { frameCount: number } };
      decode(opts: { frameIndex: number }): Promise<{ image: VideoFrame }>;
      close(): void;
    } | null = null;
    const bitmaps: ImageBitmap[] = [];

    try {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const buf = await res.arrayBuffer();
      decoder = new ImgDec({ data: buf, type: "image/webp" });
      await decoder.tracks.ready;
      const count = Math.max(1, decoder.tracks.selectedTrack?.frameCount ?? 1);
      for (let i = 0; i < count; i++) {
        const { image } = await decoder.decode({ frameIndex: i });
        try {
          const bmp = await createImageBitmap(image);
          bitmaps.push(bmp);
        } finally {
          image.close();
        }
      }
      return bitmaps;
    } catch (err) {
      for (const bmp of bitmaps) {
        try {
          bmp.close();
        } catch {
          // ignore
        }
      }
      bitmaps.length = 0;
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(`Failed to decode animated WebP ${url}: ${message}`);
    } finally {
      try {
        decoder?.close();
      } catch {
        // ignore
      }
    }
  }

  function waitForImage(img: HTMLImageElement): Promise<void> {
    const imageUrl = (): string => img.currentSrc || img.src || "<unknown-image>";
    if (img.complete) {
      return img.naturalWidth > 0
        ? Promise.resolve()
        : Promise.reject(new Error(`Failed to load image ${imageUrl()}`));
    }
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        img.removeEventListener("load", onLoad);
        img.removeEventListener("error", onError);
      };
      const onLoad = () => {
        cleanup();
        if (img.naturalWidth > 0) {
          resolve();
        } else {
          reject(new Error(`Image loaded with zero dimensions: ${imageUrl()}`));
        }
      };
      const onError = () => {
        cleanup();
        reject(new Error(`Failed to load image ${imageUrl()}`));
      };
      img.addEventListener("load", onLoad, { once: true });
      img.addEventListener("error", onError, { once: true });
    });
  }

  function buildHeroSpiralDom(): {
    root: HTMLElement;
    outer: SVGElement;
    inner: SVGElement;
    images: HTMLImageElement[];
  } {
    const root = document.createElement("div");
    root.className = "mv-hero-spiral";
    root.innerHTML = `
      <div class="mv-spiral-sanctuary">
        <svg class="mv-spiral-ring mv-spiral-ring--outer" viewBox="0 0 260 260" aria-hidden="true">
          <defs>
            <path id="mvOuterTrack" d="M 130, 130 m -102, 0 a 102,102 0 1,1 204,0 a 102,102 0 1,1 -204,0"/>
          </defs>
          <text><textPath href="#mvOuterTrack">d \u00b7 e \u00b7 n \u00b7 n \u00b7 i \u00b7 s   \u00b7   still small voice   \u00b7   l \u00b7 o \u00b7 s \u00b7 k \u00b7 a   \u00b7   soli deo gloria   \u00b7</textPath></text>
        </svg>
        <svg class="mv-spiral-ring mv-spiral-ring--inner" viewBox="0 0 190 190" aria-hidden="true">
          <defs>
            <path id="mvInnerTrack" d="M 95, 95 m -66, 0 a 66,66 0 1,1 132,0 a 66,66 0 1,1 -132,0"/>
          </defs>
          <text><textPath href="#mvInnerTrack">ordo ab chao \u00b7 create more \u00b7 consume less \u00b7 offline is peace \u00b7</textPath></text>
        </svg>
        <img class="mv-spiral-core" src="/stickers/cyber-singularity.svg" alt="" width="68" height="68">
      </div>
      <p class="mv-spiral-mantra">in the beginning was the word</p>
      <p class="mv-abc-stamp">${CollageData.BINARY_SECRET_STAMP}</p>
    `;
    const outer = root.querySelector(".mv-spiral-ring--outer") as SVGElement;
    const inner = root.querySelector(".mv-spiral-ring--inner") as SVGElement;
    const images = Array.from(root.querySelectorAll("img"));
    return { root, outer, inner, images };
  }

  function buildAsciiCardDom(): HTMLElement {
    const el = document.createElement("div");
    el.className = "mv-ascii-card";
    el.innerHTML = `<pre class="mv-ascii-box">+-----------------------+
| delete the feed &amp;     |
| go climb a mountain   |
+-----------------------+
  (\\_/) ||
  (o.o) ||</pre><span class="mv-ascii-hint">Follow the white rabbit</span>`;
    return el;
  }

  function buildMountainPathDom(stations: readonly LivingFilm.PathStationCue[]): {
    root: HTMLElement;
    items: BoundPathStation[];
  } {
    const root = document.createElement("div");
    root.className = "mv-mountain-path";
    root.innerHTML = `<svg class="mv-path-svg" viewBox="0 0 260 640" preserveAspectRatio="none" aria-hidden="true">
      <path d="M130 24 C178 96 76 168 148 240 C208 300 72 372 138 450 C190 512 88 576 130 624" fill="none" stroke="rgba(242,240,247,0.28)" stroke-width="1.5" stroke-dasharray="6 10"/>
    </svg>`;
    const list = document.createElement("div");
    list.className = "mv-path-rungs";
    const items: BoundPathStation[] = [];
    for (const cue of stations) {
      const span = document.createElement("span");
      span.className = `mv-path-station mv-path-station--${cue.tone}`;
      span.textContent = cue.label;
      list.appendChild(span);
      items.push({ cue, el: span });
    }
    root.appendChild(list);
    return { root, items };
  }

  export function mount(container: HTMLElement, spec: LivingFilm.LivingFilmSpec): Handle {
    container.innerHTML = "";
    container.style.width = `${spec.width}px`;
    container.style.height = `${spec.height}px`;

    const glHost = document.createElement("div");
    glHost.className = "mv-gl-host";
    const domLayer = document.createElement("div");
    domLayer.className = "mv-dom-layer";
    const veilEl = document.createElement("div");
    veilEl.className = "mv-cinema-veil";
    container.append(glHost, domLayer, veilEl);

    const boundPlates: BoundPlate[] = [];
    const boundSprites: BoundSprite[] = [];
    const boundVoices: BoundVoice[] = [];
    const boundScatters: BoundScatter[] = [];
    let heroSpiral: { root: HTMLElement; outer: SVGElement; inner: SVGElement; act: LivingFilm.FilmAct } | null = null;
    let asciiCard: { el: HTMLElement; act: LivingFilm.FilmAct } | null = null;
    let mountainPath: { root: HTMLElement; items: BoundPathStation[]; act: LivingFilm.FilmAct } | null = null;
    const domImagePromises: Promise<void>[] = [];

    for (const act of spec.acts) {
      // 1. Plates
      for (const p of act.plates) {
        const img = document.createElement("img");
        img.src = `/paintings/${p.stem}.webp`;
        img.alt = "";
        img.decoding = "async";
        img.className = `mv-plate mv-plate--${p.blend}`;
        img.style.left = `${p.xPct}%`;
        img.style.top = `${p.yPct}%`;
        img.style.width = `${p.widthPct}%`;
        img.style.zIndex = String(p.zIndex ?? 2);
        img.style.opacity = "0";
        domLayer.appendChild(img);
        domImagePromises.push(waitForImage(img));
        boundPlates.push({ def: p, el: img });
      }

      // 2. Sprites (animated WebP -> deterministic ImageDecoder canvas; SVG -> crisp img)
      for (const sp of act.sprites) {
        if (sp.kind === "gif") {
          const canvas = document.createElement("canvas");
          canvas.className = "mv-sprite mv-sprite--gif";
          canvas.style.left = `${sp.xPct}%`;
          canvas.style.top = `${sp.yPct}%`;
          canvas.style.width = `${sp.widthPx}px`;
          canvas.style.zIndex = String(sp.zIndex ?? 5);
          canvas.style.opacity = "0";
          domLayer.appendChild(canvas);
          boundSprites.push({
            def: sp,
            el: canvas,
            canvas,
            ctx: canvas.getContext("2d"),
            lastFrameIdx: -1,
          });
        } else {
          const img = document.createElement("img");
          img.src = `/${sp.src}`;
          img.alt = "";
          img.className = "mv-sprite mv-sprite--svg";
          img.style.left = `${sp.xPct}%`;
          img.style.top = `${sp.yPct}%`;
          img.style.width = `${sp.widthPx}px`;
          img.style.zIndex = String(sp.zIndex ?? 5);
          img.style.opacity = "0";
          domLayer.appendChild(img);
          domImagePromises.push(waitForImage(img));
          boundSprites.push({ def: sp, el: img, lastFrameIdx: -1 });
        }
      }

      // 3. Scatter letters
      if (act.scatterGlyphs.length > 0) {
        const scWrap = document.createElement("div");
        scWrap.className = "mv-scatter-wrap";
        scWrap.style.opacity = "0";
        for (const g of act.scatterGlyphs) {
          const span = document.createElement("span");
          span.className = `mv-glyph mv-glyph--${g.tone}${g.inverted ? " mv-glyph--up" : ""}`;
          span.textContent = g.glyph;
          span.style.left = `${g.xPct}%`;
          span.style.top = `${g.yPct}%`;
          if (g.sizePx) span.style.fontSize = `${g.sizePx}px`;
          scWrap.appendChild(span);
        }
        domLayer.appendChild(scWrap);
        boundScatters.push({ act, el: scWrap });
      }

      // 4. Special Hero Spiral, ASCII Card, and Mountain Path
      if (act.showHeroSpiral) {
        const spDom = buildHeroSpiralDom();
        spDom.root.style.opacity = "0";
        domLayer.appendChild(spDom.root);
        for (const img of spDom.images) {
          domImagePromises.push(waitForImage(img));
        }
        heroSpiral = { root: spDom.root, outer: spDom.outer, inner: spDom.inner, act };
      }
      if (act.showAsciiCard) {
        const card = buildAsciiCardDom();
        card.style.opacity = "0";
        domLayer.appendChild(card);
        asciiCard = { el: card, act };
      }
      if (act.pathStations && act.pathStations.length > 0) {
        const mp = buildMountainPathDom(act.pathStations);
        mp.root.style.opacity = "0";
        domLayer.appendChild(mp.root);
        mountainPath = { ...mp, act };
      }

      // 5. Typographic voices across all registers
      for (const v of act.voices) {
        const el = document.createElement(v.register === "epigraph" ? "blockquote" : "p");
        el.className = `mv-voice mv-voice--${v.register} mv-font--${v.font} mv-tone--${v.tone}`;
        el.style.left = `${v.xPct}%`;
        el.style.top = `${v.yPct}%`;
        el.style.fontSize = `${v.sizePx}px`;
        if (v.maxWidthCh) el.style.maxWidth = `${v.maxWidthCh}ch`;
        if (v.align) el.style.textAlign = v.align;
        el.style.zIndex = String(v.zIndex ?? 6);
        el.style.opacity = "0";

        let liveEl: HTMLElement | undefined;
        if (v.register === "typewriter") {
          const box = document.createElement("span");
          box.className = "mv-tw-box";
          const ghost = document.createElement("span");
          ghost.className = "mv-tw-ghost";
          ghost.textContent = v.text;
          const live = document.createElement("span");
          live.className = "mv-tw-live";
          box.append(ghost, live);
          el.appendChild(box);
          liveEl = live;
          if (v.cite) {
            const cite = document.createElement("cite");
            cite.textContent = v.cite;
            el.appendChild(cite);
          }
        } else {
          el.textContent = v.register === "epigraph" ? `\u201c${v.text}\u201d` : v.text;
          if (v.cite) {
            const cite = document.createElement("cite");
            cite.textContent = v.cite;
            el.appendChild(cite);
          }
        }

        domLayer.appendChild(el);
        boundVoices.push({ def: v, el, liveEl });
      }
    }

    const domImagesReady = Promise.all(domImagePromises);
    void domImagesReady.catch(() => undefined);

    let pixiApp: Application | null = null;
    let gl: WebGL2RenderingContext | null = null;
    let glCanvas: HTMLCanvasElement | null = null;
    let contextLost = false;
    let quad: Shaders.AtmosphereQuad | null = null;
    let motifs: Motifs.MotifsLayer | null = null;
    const backdrops: LoadedBackdrop[] = [];
    let disposed = false;
    let simStepIndex = -1;

    const onWebGLContextLost = (): void => {
      contextLost = true;
    };

    const isContextLost = (): boolean => contextLost || !gl || gl.isContextLost();

    const nightPalette = Atmosphere.resolvePalette({
      theme: "night",
      lens: "chiaroscuro",
      reducedMotion: false,
    });
    const dreamPalette = Atmosphere.resolvePalette({
      theme: "night",
      lens: "dreamcore",
      reducedMotion: false,
    });

    const lerpRgb = (
      a: readonly [number, number, number],
      b: readonly [number, number, number],
      t: number,
    ): [number, number, number] => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];

    const resetMotifs = (): void => {
      if (!pixiApp) return;
      if (motifs) {
        try {
          if (motifs.container.parent === pixiApp.stage) {
            pixiApp.stage.removeChild(motifs.container);
          }
        } catch {
          // ignore
        }
        try {
          motifs.destroy();
        } catch {
          // ignore
        }
      }
      motifs = Motifs.createLayer(spec.width, spec.height, Motifs.DEFAULT_SEED, {
        moteCount: 168,
        trailCapacity: 24,
      });
      pixiApp.stage.addChild(motifs.container);
      simStepIndex = -1;
    };

    const stepMotifsAt = (stepIndex: number): void => {
      if (!motifs) return;
      const stepDt = 1 / spec.fps;
      const stepT = Math.min(spec.durationS, stepIndex / spec.fps);
      const stepBlend = LivingFilm.computeActBlend(spec, stepT);
      const { breath: stepBreath, pulse: stepPulse } = Shaders.computeLivingPulse(stepT);
      const stepPtrX = Math.sin(stepT * 0.23) * 0.48;
      const stepPtrY = Math.cos(stepT * 0.17) * 0.34;
      const stepDMix = stepBlend.dreamMix;
      motifs.update(stepDt, stepT, stepBlend.scrollProgress, stepPtrX, stepPtrY, {
        starColor: stepDMix > 0.18 ? 0xf2dcfb : 0xe8d9b8,
        prismColor: 0x9ec8ff,
        dreamcoreMix: stepDMix * 0.5,
        breath: stepBreath,
        pulse: stepPulse,
        isLightTheme: false,
      });
    };

    const dispose = (): void => {
      if (disposed) return;
      disposed = true;
      simStepIndex = -1;

      if (glCanvas) {
        try {
          glCanvas.removeEventListener("webglcontextlost", onWebGLContextLost);
        } catch {
          // ignore
        }
        glCanvas = null;
      }

      if (quad) {
        try {
          quad.destroy();
        } catch {
          // ignore
        }
        quad = null;
      }

      if (motifs) {
        try {
          motifs.destroy();
        } catch {
          // ignore
        }
        motifs = null;
      }

      for (const bg of backdrops) {
        try {
          bg.texture.destroy(true);
        } catch {
          // ignore
        }
        try {
          bg.bitmap.close();
        } catch {
          // ignore
        }
      }
      backdrops.length = 0;

      for (const sp of boundSprites) {
        if (sp.frames) {
          for (const f of sp.frames) {
            try {
              f.close();
            } catch {
              // ignore
            }
          }
          sp.frames.length = 0;
          sp.frames = undefined;
        }
      }

      if (pixiApp) {
        try {
          pixiApp.destroy(true, { children: true });
        } catch {
          // ignore
        }
        pixiApp = null;
      }
      gl = null;
    };

    const ready = (async () => {
      try {
        if (document.fonts && document.fonts.ready) {
          await document.fonts.ready;
        }
        if (disposed) return;

        const app = new Application();
        await app.init({
          width: spec.width,
          height: spec.height,
          resolution: 1,
          antialias: true,
          autoStart: false,
          backgroundAlpha: 1,
          backgroundColor: 0x090b1a,
          preference: "webgl",
          preserveDrawingBuffer: true,
          powerPreference: "high-performance",
        });
        if (disposed) {
          try {
            app.destroy(true, { children: true });
          } catch {
            // ignore
          }
          return;
        }

        const rendererGl = (app.renderer as unknown as { gl?: WebGL2RenderingContext }).gl ?? null;
        if (!rendererGl || rendererGl.isContextLost()) {
          try {
            app.destroy(true, { children: true });
          } catch {
            // ignore
          }
          throw new Error("WebGL2 context unavailable or lost during initialization");
        }

        pixiApp = app;
        gl = rendererGl;
        glCanvas = app.canvas;
        glCanvas.addEventListener("webglcontextlost", onWebGLContextLost);

        glCanvas.style.width = "100%";
        glCanvas.style.height = "100%";
        glCanvas.style.display = "block";
        glHost.appendChild(glCanvas);

        quad = Shaders.createAtmosphereQuad(spec.width, spec.height, nightPalette);
        motifs = Motifs.createLayer(spec.width, spec.height, Motifs.DEFAULT_SEED, {
          moteCount: 168,
          trailCapacity: 24,
        });
        pixiApp.stage.addChild(quad.mesh, motifs.container);

        // Load all 6 Act GPU backdrop textures
        for (const act of spec.acts) {
          if (disposed) return;
          const loaded = await loadBitmapTexture(`/paintings/${act.backdropStem}.webp`);
          if (disposed) {
            try {
              loaded.texture.destroy(true);
            } catch {
              // ignore
            }
            try {
              loaded.bitmap.close();
            } catch {
              // ignore
            }
            return;
          }
          backdrops.push({ stem: act.backdropStem, ...loaded });
        }

        // Decode all animated Vortex WebP sprites deterministically
        if (disposed) return;
        await Promise.all(
          boundSprites.map(async (sp) => {
            if (disposed || sp.def.kind !== "gif" || !sp.canvas) return;
            const frames = await decodeAnimatedWebpFrames(`/${sp.def.src}`);
            if (disposed) {
              for (const f of frames) {
                try {
                  f.close();
                } catch {
                  // ignore
                }
              }
              return;
            }
            if (frames.length > 0) {
              sp.frames = frames;
              sp.canvas.width = frames[0]!.width;
              sp.canvas.height = frames[0]!.height;
            }
          }),
        );
        if (disposed) return;

        await domImagesReady;
        if (disposed) return;

        seek(0);
      } catch (err) {
        if (disposed) return;
        dispose();
        throw err;
      }
    })();

    function seek(rawTimeS: number): void {
      if (disposed || !pixiApp || !quad || !motifs || backdrops.length === 0) return;
      if (isContextLost()) {
        throw new Error("WebGL2 context lost during render");
      }

      const t = Math.max(0, Math.min(spec.durationS, Number.isFinite(rawTimeS) ? rawTimeS : 0));
      const targetStep = Math.round(t * spec.fps);

      if (simStepIndex < 0 || targetStep < simStepIndex) {
        resetMotifs();
        for (let s = 0; s <= targetStep; s++) {
          stepMotifsAt(s);
        }
      } else if (targetStep > simStepIndex) {
        for (let s = simStepIndex + 1; s <= targetStep; s++) {
          stepMotifsAt(s);
        }
      }
      simStepIndex = targetStep;

      const blend = LivingFilm.computeActBlend(spec, t);
      const { breath, pulse } = Shaders.computeLivingPulse(t);

      // Gentle autonomous gaze drift so blinking living eyes & shader parallax feel conscious
      const ptrX = Math.sin(t * 0.23) * 0.48;
      const ptrY = Math.cos(t * 0.17) * 0.34;

      const bgA = backdrops[blend.actAIndex] ?? backdrops[0]!;
      const bgB = backdrops[blend.actBIndex] ?? bgA;
      quad.setArtTextures(bgA.texture, bgB.texture);

      const dMix = blend.dreamMix;
      quad.update({
        time: t,
        scroll: blend.scrollProgress,
        pointerX: ptrX,
        pointerY: ptrY,
        dreamMix: dMix,
        breath,
        pulse,
        hasArt: 1,
        artMix: blend.mix,
        aspA: bgA.aspect,
        aspB: bgB.aspect,
        bg: lerpRgb(nightPalette.bg, dreamPalette.bg, dMix),
        mid: lerpRgb(nightPalette.mid, dreamPalette.mid, dMix),
        accent: lerpRgb(nightPalette.accent, dreamPalette.accent, dMix),
        prism: lerpRgb(nightPalette.prism, dreamPalette.prism, dMix),
      });

      pixiApp.render();
      gl?.flush();
      if (isContextLost()) {
        throw new Error("WebGL2 context lost during render");
      }

      // Update plates
      for (const item of boundPlates) {
        const p = item.def;
        const env = LivingFilm.computeEnvelope(t, p.enterS, p.exitS, p.fadeInS ?? 1.8, p.fadeOutS ?? 2.0);
        if (!env.active) {
          item.el.style.opacity = "0";
          continue;
        }
        const breathLift = (breath - 0.5) * -6;
        const dx = (p.driftX ?? 0) * (env.progress - 0.5);
        const dy = (p.driftY ?? -10) * (env.progress - 0.5) + breathLift;
        const sc = (p.scaleStart ?? 0.99) + ((p.scaleEnd ?? 1.03) - (p.scaleStart ?? 0.99)) * env.progress;
        item.el.style.opacity = (p.opacity * env.alpha).toFixed(4);
        item.el.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
      }

      // Update sprites (deterministic stepped WebP frame selection)
      for (const sp of boundSprites) {
        const d = sp.def;
        const env = LivingFilm.computeEnvelope(t, d.enterS, d.exitS, 1.4, 1.6);
        if (!env.active) {
          sp.el.style.opacity = "0";
          continue;
        }
        const bob = d.bobPx ? Math.sin(t * 1.15 + d.xPct) * d.bobPx : 0;
        const tilt = d.tiltDeg ?? 0;
        sp.el.style.opacity = (d.opacity * env.alpha).toFixed(4);
        sp.el.style.transform = `translate3d(0, ${bob.toFixed(2)}px, 0) rotate(${tilt}deg)`;

        if (sp.frames && sp.frames.length > 0 && sp.ctx && sp.canvas) {
          const fps = d.fps ?? 6;
          const idx = Math.floor(t * fps + 1e-9) % sp.frames.length;
          if (idx !== sp.lastFrameIdx) {
            sp.lastFrameIdx = idx;
            sp.ctx.clearRect(0, 0, sp.canvas.width, sp.canvas.height);
            sp.ctx.drawImage(sp.frames[idx]!, 0, 0);
          }
        }
      }

      // Update scatter glyphs
      for (const sc of boundScatters) {
        const env = LivingFilm.computeEnvelope(t, sc.act.startS + 0.4, sc.act.endS + 0.4, 1.8, 1.8);
        sc.el.style.opacity = env.alpha.toFixed(4);
      }

      // Update Act I Hero Spiral & ASCII Card
      if (heroSpiral) {
        const env = LivingFilm.computeEnvelope(t, heroSpiral.act.startS + 0.4, heroSpiral.act.endS - 0.2, 2.0, 2.0);
        heroSpiral.root.style.opacity = env.alpha.toFixed(4);
        heroSpiral.outer.style.transform = `rotate(${((t / 74) * 360).toFixed(2)}deg)`;
        heroSpiral.inner.style.transform = `rotate(${(-((t / 92) * 360)).toFixed(2)}deg)`;
      }
      if (asciiCard) {
        const env = LivingFilm.computeEnvelope(t, asciiCard.act.startS + 1.8, asciiCard.act.endS - 0.6, 1.6, 1.8);
        asciiCard.el.style.opacity = env.alpha.toFixed(4);
        const bob = Math.sin(t * 0.95) * 4;
        asciiCard.el.style.transform = `translate3d(0, ${bob.toFixed(2)}px, 0) rotate(-1.5deg)`;
      }

      // Update Act III Mountain Path
      if (mountainPath) {
        const actEnv = LivingFilm.computeEnvelope(t, mountainPath.act.startS + 0.5, mountainPath.act.endS + 0.4, 1.6, 1.8);
        mountainPath.root.style.opacity = actEnv.alpha.toFixed(4);
        for (const item of mountainPath.items) {
          const env = LivingFilm.computeEnvelope(t, item.cue.enterS, item.cue.exitS, 1.1, 1.4);
          const dy = (1 - env.alpha) * -10;
          item.el.style.opacity = (env.alpha * (item.cue.tone === "black" ? 0.82 : 0.72)).toFixed(4);
          item.el.style.transform = `translate3d(${item.cue.shiftPx}px, ${dy.toFixed(2)}px, 0)`;
        }
      }

      // Update voices & typewriters
      for (const item of boundVoices) {
        const v = item.def;
        const env = LivingFilm.computeEnvelope(t, v.enterS, v.exitS, 1.5, 1.7);
        if (!env.active) {
          item.el.style.opacity = "0";
          continue;
        }
        const dy = (v.driftY ?? -8) * (env.progress - 0.5);
        const centerX = v.align === "center" ? "-50%" : "0";
        const rot = v.rotateDeg ? ` rotate(${v.rotateDeg}deg)` : "";
        item.el.style.opacity = (v.opacity * env.alpha).toFixed(4);
        if (v.register !== "vertical-manifesto") {
          item.el.style.transform = `translate3d(${centerX}, ${dy.toFixed(2)}px, 0)${rot}`;
        } else {
          item.el.style.transform = `translate3d(0, ${dy.toFixed(2)}px, 0) rotate(180deg)`;
        }

        if (v.register === "typewriter" && item.liveEl) {
          const slice = LivingFilm.resolveTypewriterSlice(
            v.text,
            t,
            v.typeStartS ?? v.enterS + 0.4,
            v.typeEndS ?? v.exitS - 2.0,
          );
          item.liveEl.textContent = slice.visible;
          item.el.dataset.typing = slice.typing ? "true" : "false";
        }
      }

      // Opening fade-in (0 -> 1.5s) and closing fade-out (duration - 2.4s -> duration)
      const fadeInVeil = 1 - LivingFilm.smoothstep(0, 1.5, t);
      const fadeOutVeil = LivingFilm.smoothstep(spec.durationS - 2.4, spec.durationS, t);
      veilEl.style.opacity = Math.max(fadeInVeil, fadeOutVeil).toFixed(4);
    }

    return { spec, ready, isContextLost, seek, dispose };
  }
}
