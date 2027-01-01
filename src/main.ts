import { CollageData } from "../data/collage.data";
import { Config } from "./core/Config";
import { Logger } from "./core/Logger";
import { Store } from "./core/Store";
import { Telemetry } from "./core/Telemetry";
import type { Atmosphere } from "./domain/Atmosphere";
import { CuriosityDrawer } from "./ui/CuriosityDrawer";
import { LadderGame } from "./ui/LadderGame";
import { Navigation } from "./ui/Navigation";
import { ScrollAlchemy } from "./ui/ScrollAlchemy";
import { ThemeController } from "./ui/ThemeController";
import type { VimCommandBar } from "./ui/VimCommandBar";
import { WhisperSecrets } from "./ui/WhisperSecrets";

const runtime = Config.get();
Logger.configure({ level: runtime.logLevel });
const log = Logger.scope("app");

Store.hydrate();
Telemetry.start();

const motionQuery =
  typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

function currentAtmosphere(): Atmosphere.State {
  const state = Store.get();
  return {
    theme: state.theme,
    lens: state.lens,
    reducedMotion: motionQuery?.matches ?? false,
  };
}

let stageController: Atmosphere.StageController | null = null;
let stageLoading = false;
let latestScrollRatio = 0;

function forwardAtmosphere(): void {
  stageController?.setAtmosphere(currentAtmosphere());
}

async function loadLivingStage(): Promise<void> {
  if (stageLoading || stageController || !runtime.enableCanvas) return;
  const container = document.getElementById("void-stage");
  if (!container) return;

  stageLoading = true;
  try {
    const { Stage } = await import("./canvas/Stage");
    // Yield a macrotask after dynamic module evaluation so WebGL init never chains onto parse/eval.
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, 0);
    });
    stageController = await Stage.mount({
      container,
      initial: currentAtmosphere(),
      onStats(stats) {
        Telemetry.recordStageStats(stats);
      },
    });
    stageController.setScrollProgress(latestScrollRatio);
    container.classList.add("is-ready");
    log.debug("Living conscious canvas mounted");
  } catch (error) {
    stageLoading = false;
    log.warn("Living stage mount deferred to static atmosphere", {
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}

function scheduleLivingStage(): void {
  if (!runtime.enableCanvas || !document.getElementById("void-stage")) {
    return;
  }

  let triggered = false;
  let idleHandle: number | null = null;
  let timerHandle: number | null = null;

  const triggerOnce = (): void => {
    if (triggered) return;
    triggered = true;
    cleanupTriggers();
    void loadLivingStage();
  };

  const cleanupTriggers = (): void => {
    window.removeEventListener("pointermove", triggerOnce);
    window.removeEventListener("pointerdown", triggerOnce);
    window.removeEventListener("touchstart", triggerOnce);
    window.removeEventListener("keydown", triggerOnce);
    window.removeEventListener("scroll", triggerOnce);
    if (idleHandle !== null && typeof window.cancelIdleCallback === "function") {
      window.cancelIdleCallback(idleHandle);
      idleHandle = null;
    }
    if (timerHandle !== null) {
      window.clearTimeout(timerHandle);
      timerHandle = null;
    }
  };

  window.addEventListener("pointermove", triggerOnce, { passive: true, once: true });
  window.addEventListener("pointerdown", triggerOnce, { passive: true, once: true });
  window.addEventListener("touchstart", triggerOnce, { passive: true, once: true });
  window.addEventListener("keydown", triggerOnce, { passive: true, once: true });
  window.addEventListener("scroll", triggerOnce, { passive: true, once: true });

  // Boot the breathing conscious canvas gracefully after first paint on desktop viewports,
  // and on first touch/scroll (or calm idle) on narrow/mobile viewports so LCP & TBT stay fast.
  const isDesktopViewport =
    window.innerWidth >= 960 &&
    !(typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches);

  const bootDelayMs = isDesktopViewport ? 650 : 4200;

  const startIdleBoot = (): void => {
    if (triggered) return;
    timerHandle = window.setTimeout(() => {
      if (triggered) return;
      if (typeof window.requestIdleCallback === "function") {
        idleHandle = window.requestIdleCallback(() => triggerOnce(), { timeout: 900 });
      } else {
        triggerOnce();
      }
    }, bootDelayMs);
  };

  if (document.readyState === "complete") {
    startIdleBoot();
  } else {
    window.addEventListener("load", startIdleBoot, { once: true });
  }
}

// The storm sea only starts rolling once its chapter is about to scroll into view
const seaPlate = document.querySelector<HTMLElement>("#depths > picture.chamber-bg");
if (seaPlate && !motionQuery?.matches) {
  const seaGate = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      seaGate.disconnect();
      void import("./canvas/Sea")
        .then(({ Sea }) => Sea.mount(seaPlate))
        .catch((error) => {
          log.warn("Failed to animate the sea", {
            reason: error instanceof Error ? error.message : String(error),
          });
        });
    },
    { rootMargin: "200px" },
  );
  seaGate.observe(seaPlate);
}

// Mount progressive-enhancement UI controllers
ThemeController.mount({
  onRabbitToggle() {
    void loadLivingStage();
  },
});

let vimBarPromise: Promise<VimCommandBar.Controller> | null = null;

function openVimCommandBar(): void {
  if (!vimBarPromise) {
    vimBarPromise = import("./ui/VimCommandBar")
      .then(({ VimCommandBar }) =>
        VimCommandBar.mount({
          onLensToggle() {
            void loadLivingStage();
          },
        }),
      )
      .catch((error) => {
        vimBarPromise = null;
        throw error;
      });
  }
  void vimBarPromise
    .then((bar) => bar.open())
    .catch((error) => {
      log.warn("Failed to open Vim command bar", {
        reason: error instanceof Error ? error.message : String(error),
      });
    });
}

Navigation.mount({
  onScrollProgress(ratio) {
    latestScrollRatio = ratio;
    stageController?.setScrollProgress(ratio);
  },
  onOpenCommandBar: openVimCommandBar,
});

CuriosityDrawer.mount();
LadderGame.mount();
WhisperSecrets.mount();
ScrollAlchemy.mount({ reducedMotion: motionQuery?.matches ?? false });

Store.subscribe(() => {
  forwardAtmosphere();
});

motionQuery?.addEventListener("change", forwardAtmosphere);

// Passive rAF-throttled pointer forwarding normalized cleanly to [-1, 1] around viewport center
let pointerRaf = 0;
let pendingNormX = 0;
let pendingNormY = 0;

window.addEventListener(
  "pointermove",
  (event) => {
    if (!stageController) return;
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;
    pendingNormX = Math.max(-1, Math.min(1, (event.clientX / width) * 2 - 1));
    pendingNormY = Math.max(-1, Math.min(1, (event.clientY / height) * 2 - 1));
    if (pointerRaf !== 0) return;
    pointerRaf = window.requestAnimationFrame(() => {
      pointerRaf = 0;
      stageController?.setPointer(pendingNormX, pendingNormY);
    });
  },
  { passive: true },
);

scheduleLivingStage();

log.info("void living canvas initialized", {
  version: runtime.buildVersion,
  canonical: runtime.canonicalOrigin,
  whisper: CollageData.HEX_CONSOLE_WHISPER,
});
