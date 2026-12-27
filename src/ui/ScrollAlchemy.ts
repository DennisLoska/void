import { Logger } from "../core/Logger";

export namespace ScrollAlchemy {
  export interface MountOptions {
    readonly root?: Document;
    readonly reducedMotion?: boolean;
  }

  export interface Controller {
    refresh(): void;
    dispose(): void;
  }

  const log = Logger.scope("ui:scroll-alchemy");

  /**
   * Computes normalized viewport scroll progress in [-1, 1] (0 at viewport center)
   * and a smooth visibility envelope in [0, 1] for compositor-only drift & emergence.
   */
  export function computeScrollProgress(
    rectTop: number,
    rectHeight: number,
    viewportHeight: number,
  ): { readonly progress: number; readonly visibility: number } {
    if (!Number.isFinite(viewportHeight) || viewportHeight <= 0) {
      return { progress: 0, visibility: 1 };
    }
    const center = rectTop + rectHeight * 0.5;
    const raw = (center - viewportHeight * 0.5) / (viewportHeight * 0.65);
    const progress = Math.max(-1, Math.min(1, raw));
    const dist = Math.abs(progress);
    const visibility = Math.max(0.18, Math.min(1, 1 - dist * dist * 0.72));
    return { progress, visibility };
  }

  export function mount(options: MountOptions = {}): Controller {
    const doc = options.root ?? document;
    const win = doc.defaultView ?? (typeof window !== "undefined" ? window : null);

    const motionReduced =
      options.reducedMotion ??
      (typeof win?.matchMedia === "function"
        ? win.matchMedia("(prefers-reduced-motion: reduce)").matches
        : false);

    const fxNodes = Array.from(doc.querySelectorAll<HTMLElement>("[data-scroll-fx]"));
    const twNodes = Array.from(doc.querySelectorAll<HTMLElement>("[data-typewriter]"));

    if (motionReduced || !win) {
      // Static accessible reveal: zero hidden text or scroll transforms under reduced motion.
      for (const el of fxNodes) {
        el.dataset.fxVisible = "true";
      }
      for (const el of twNodes) {
        const live = el.querySelector<HTMLElement>("[data-tw-live]");
        const full = el.dataset.typewriter ?? "";
        if (live) live.textContent = full;
        el.dataset.twDone = "true";
      }
      return {
        refresh() {},
        dispose() {},
      };
    }

    // Activate progressive scroll alchemy styling only once JS is hydrated.
    if (doc.documentElement?.dataset) {
      doc.documentElement.dataset.alchemy = "ready";
    }

    const activeFx = new Set<HTMLElement>();
    const twTimers = new Set<number>();
    const startedTw = new WeakSet<HTMLElement>();
    let rafId = 0;
    let disposed = false;

    const paintVisibleFx = (): void => {
      rafId = 0;
      if (disposed) return;
      const vh = win.innerHeight || 900;
      for (const el of activeFx) {
        const rect = el.getBoundingClientRect();
        const { progress, visibility } = computeScrollProgress(rect.top, rect.height, vh);
        el.style.setProperty("--sx", progress.toFixed(3));
        el.style.setProperty("--sv", visibility.toFixed(3));
      }
    };

    const schedulePaint = (): void => {
      if (disposed || rafId !== 0 || activeFx.size === 0) return;
      rafId = win.requestAnimationFrame(paintVisibleFx);
    };

    const startTypewriter = (el: HTMLElement): void => {
      if (startedTw.has(el)) return;
      startedTw.add(el);
      const full = el.dataset.typewriter ?? "";
      const live = el.querySelector<HTMLElement>("[data-tw-live]");
      if (!live || full.length === 0) {
        el.dataset.twDone = "true";
        return;
      }

      el.dataset.twRunning = "true";
      let cursor = 0;
      const stepChars = full.length > 140 ? 2 : 1;

      const tick = (): void => {
        if (disposed) return;
        cursor = Math.min(full.length, cursor + stepChars);
        live.textContent = full.slice(0, cursor);
        if (cursor >= full.length) {
          el.dataset.twRunning = "false";
          el.dataset.twDone = "true";
          return;
        }
        const ch = full[cursor - 1] ?? "";
        const pause = ch === "." || ch === ":" || ch === "," ? 95 : 26;
        const id = win.setTimeout(() => {
          twTimers.delete(id);
          tick();
        }, pause);
        twTimers.add(id);
      };

      const startId = win.setTimeout(() => {
        twTimers.delete(startId);
        tick();
      }, 140);
      twTimers.add(startId);
    };

    let fxObserver: IntersectionObserver | null = null;
    let twObserver: IntersectionObserver | null = null;

    if (typeof IntersectionObserver === "function") {
      fxObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const target = entry.target as HTMLElement;
            if (entry.isIntersecting) {
              activeFx.add(target);
              target.dataset.fxVisible = "true";
            } else {
              activeFx.delete(target);
            }
          }
          schedulePaint();
        },
        { rootMargin: "14% 0px 14% 0px", threshold: 0.01 },
      );
      for (const el of fxNodes) {
        fxObserver.observe(el);
      }

      twObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const target = entry.target as HTMLElement;
              startTypewriter(target);
              twObserver?.unobserve(target);
            }
          }
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.18 },
      );
      for (const el of twNodes) {
        twObserver.observe(el);
      }
    } else {
      for (const el of fxNodes) {
        el.dataset.fxVisible = "true";
        activeFx.add(el);
      }
      for (const el of twNodes) {
        startTypewriter(el);
      }
    }

    const onScroll = (): void => {
      schedulePaint();
    };

    win.addEventListener("scroll", onScroll, { passive: true });
    win.addEventListener("resize", onScroll, { passive: true });
    schedulePaint();
    log.debug("Scroll alchemy initialized", { fxCount: fxNodes.length, twCount: twNodes.length });

    return {
      refresh() {
        schedulePaint();
      },
      dispose() {
        disposed = true;
        if (rafId !== 0) {
          win.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        for (const id of twTimers) {
          win.clearTimeout(id);
        }
        twTimers.clear();
        fxObserver?.disconnect();
        twObserver?.disconnect();
        activeFx.clear();
        win.removeEventListener("scroll", onScroll);
        win.removeEventListener("resize", onScroll);
      },
    };
  }
}
