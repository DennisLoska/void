import { SiteConfig } from "../../config/site.config";
import { Logger } from "../core/Logger";
import { Ascent } from "../domain/Ascent";
import { ThemeController } from "./ThemeController";

export namespace Navigation {
  export interface MountOptions {
    readonly root?: Document;
    readonly onScrollProgress?: (ratio: number) => void;
    readonly clockIntervalMs?: number;
  }

  export interface Controller {
    refresh(): void;
    dispose(): void;
  }

  const log = Logger.scope("ui:nav");
  const RAIL_TRAVEL_PX = 105;

  const berlinFormatter = new Intl.DateTimeFormat("de-DE", {
    timeZone: SiteConfig.AUTHOR.timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  export function formatBerlinTime(date: Date = new Date()): string {
    return berlinFormatter.format(date);
  }

  export function computeScrollRatio(
    scrollY: number,
    documentHeight: number,
    viewportHeight: number,
  ): number {
    const maxScroll = documentHeight - viewportHeight;
    if (maxScroll <= 0 || !Number.isFinite(maxScroll)) {
      return 0;
    }
    const raw = scrollY / maxScroll;
    return Math.max(0, Math.min(1, Math.round(raw * 1000) / 1000));
  }

  export function mount(options: MountOptions = {}): Controller {
    const doc = options.root ?? document;
    const win = doc.defaultView ?? window;

    const railCode = doc.querySelector<HTMLElement>("[data-rail-code]");
    const railLabel = doc.querySelector<HTMLElement>("[data-rail-label]");
    const railMarker = doc.querySelector<HTMLElement>("[data-rail-marker]");
    const railClock = doc.querySelector<HTMLElement>("[data-rail-clock]");
    const hudClock = doc.querySelector<HTMLElement>("[data-hud-clock]");

    let rafId = 0;
    let lastRatio = -1;

    const updateClock = (): void => {
      const hhmm = formatBerlinTime();
      if (railClock) railClock.textContent = `${hhmm} BER`;
      if (hudClock) hudClock.textContent = hhmm;
    };

    const updateScroll = (): void => {
      rafId = 0;
      const scrollY = win.scrollY;
      // Avoid forcing synchronous full-document scrollHeight layout on Frame 1 at scrollY === 0.
      const ratio =
        scrollY <= 0
          ? 0
          : computeScrollRatio(scrollY, doc.documentElement.scrollHeight, win.innerHeight);
      if (ratio === lastRatio) return;
      lastRatio = ratio;

      const elevation = Ascent.elevationLabel(ratio);
      if (railCode) railCode.textContent = elevation.code;
      if (railLabel) railLabel.textContent = elevation.label;
      if (railMarker) {
        const y = Math.round(ratio * RAIL_TRAVEL_PX * 10) / 10;
        railMarker.style.transform = `translateY(${y}px)`;
      }

      options.onScrollProgress?.(ratio);
    };

    const scheduleScrollUpdate = (): void => {
      if (rafId !== 0) return;
      rafId = win.requestAnimationFrame(updateScroll);
    };

    const onResize = (): void => {
      scheduleScrollUpdate();
    };

    // Quiet Vim-motion easter egg: j/k drifts down/up the living painting, respecting reduced motion.
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (ThemeController.isEditableTarget(event.target)) return;
      if (event.key !== "j" && event.key !== "k") return;
      const prefersReduced =
        typeof win.matchMedia === "function" &&
        win.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const behavior: ScrollBehavior = prefersReduced ? "auto" : "smooth";
      win.scrollBy({ top: event.key === "j" ? 180 : -180, behavior });
    };

    doc.addEventListener("keydown", onKeyDown);
    win.addEventListener("scroll", scheduleScrollUpdate, { passive: true });
    win.addEventListener("resize", onResize, { passive: true });

    updateClock();
    scheduleScrollUpdate();

    const clockIntervalMs = options.clockIntervalMs ?? 30_000;
    const clockTimer =
      railClock || hudClock ? win.setInterval(updateClock, clockIntervalMs) : null;
    log.debug("Navigation controller mounted");

    return {
      refresh() {
        lastRatio = -1;
        updateClock();
        updateScroll();
      },
      dispose() {
        if (rafId !== 0) {
          win.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (clockTimer !== null) {
          win.clearInterval(clockTimer);
        }
        doc.removeEventListener("keydown", onKeyDown);
        win.removeEventListener("scroll", scheduleScrollUpdate);
        win.removeEventListener("resize", onResize);
      },
    };
  }
}
