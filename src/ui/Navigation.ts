import { SiteConfig } from "../../config/site.config";
import { Logger } from "../core/Logger";
import { Ascent } from "../domain/Ascent";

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

    const header = doc.querySelector<HTMLElement>(".site-header");
    const navToggle = doc.querySelector<HTMLButtonElement>('[data-action="toggle-nav"]');
    const navLinks = Array.from(doc.querySelectorAll<HTMLAnchorElement>(".site-nav a"));

    let rafId = 0;
    let lastRatio = -1;

    const closeNav = (): void => {
      if (!header || !navToggle) return;
      header.dataset.navOpen = "false";
      navToggle.setAttribute("aria-expanded", "false");
    };

    const toggleNav = (): void => {
      if (!header || !navToggle) return;
      const isOpen = header.dataset.navOpen === "true";
      const next = !isOpen;
      header.dataset.navOpen = String(next);
      navToggle.setAttribute("aria-expanded", String(next));
    };

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && header?.dataset.navOpen === "true") {
        closeNav();
        navToggle?.focus();
      }
    };

    const updateClock = (): void => {
      if (!railClock) return;
      railClock.textContent = `${formatBerlinTime()} BER`;
    };

    const updateScroll = (): void => {
      rafId = 0;
      const docEl = doc.documentElement;
      const ratio = computeScrollRatio(win.scrollY, docEl.scrollHeight, win.innerHeight);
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
      if (win.innerWidth > 640 && header?.dataset.navOpen === "true") {
        closeNav();
      }
      scheduleScrollUpdate();
    };

    navToggle?.addEventListener("click", toggleNav);
    for (const link of navLinks) {
      link.addEventListener("click", closeNav);
    }
    doc.addEventListener("keydown", onKeyDown);
    win.addEventListener("scroll", scheduleScrollUpdate, { passive: true });
    win.addEventListener("resize", onResize, { passive: true });

    updateClock();
    updateScroll();

    const clockIntervalMs = options.clockIntervalMs ?? 30_000;
    const clockTimer = win.setInterval(updateClock, clockIntervalMs);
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
        win.clearInterval(clockTimer);
        navToggle?.removeEventListener("click", toggleNav);
        for (const link of navLinks) {
          link.removeEventListener("click", closeNav);
        }
        doc.removeEventListener("keydown", onKeyDown);
        win.removeEventListener("scroll", scheduleScrollUpdate);
        win.removeEventListener("resize", onResize);
      },
    };
  }
}
