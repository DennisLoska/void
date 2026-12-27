import { Config } from "./core/Config";
import { Logger } from "./core/Logger";
import { Store } from "./core/Store";
import { Telemetry } from "./core/Telemetry";
import type { Atmosphere } from "./domain/Atmosphere";
import { CuriosityDrawer } from "./ui/CuriosityDrawer";
import { LadderGame } from "./ui/LadderGame";
import { Navigation } from "./ui/Navigation";
import { ThemeController } from "./ui/ThemeController";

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
  const container = document.getElementById("loska-stage");
  if (!container) return;

  stageLoading = true;
  try {
    const { Stage } = await import("./canvas/Stage");
    stageController = await Stage.mount({
      container,
      initial: currentAtmosphere(),
      onStats(stats) {
        Telemetry.recordStageStats(stats);
      },
    });
    stageController.setScrollProgress(latestScrollRatio);
    container.classList.add("is-ready");
    log.debug("Living stage mounted");
  } catch (error) {
    stageLoading = false;
    log.warn("Living stage mount deferred to static atmosphere", {
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}

function scheduleLivingStage(): void {
  if (!runtime.enableCanvas || !document.getElementById("loska-stage")) {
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
    window.removeEventListener("pointerdown", triggerOnce);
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

  window.addEventListener("pointerdown", triggerOnce, { passive: true, once: true });
  window.addEventListener("scroll", triggerOnce, { passive: true, once: true });

  window.requestAnimationFrame(() => {
    if (typeof window.requestIdleCallback === "function") {
      idleHandle = window.requestIdleCallback(() => triggerOnce(), { timeout: 1200 });
    } else {
      timerHandle = window.setTimeout(triggerOnce, 900);
    }
  });
}

// Mount progressive-enhancement UI controllers
ThemeController.mount({
  onRabbitToggle() {
    void loadLivingStage();
  },
});

Navigation.mount({
  onScrollProgress(ratio) {
    latestScrollRatio = ratio;
    stageController?.setScrollProgress(ratio);
  },
});

CuriosityDrawer.mount();
LadderGame.mount();

Store.subscribe(() => {
  forwardAtmosphere();
});

motionQuery?.addEventListener("change", forwardAtmosphere);

// Passive rAF-throttled pointer forwarding to the canvas stage
let pointerRaf = 0;
let pendingNormX = 0.5;
let pendingNormY = 0.5;

window.addEventListener(
  "pointermove",
  (event) => {
    if (!stageController) return;
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;
    pendingNormX = Math.max(0, Math.min(1, event.clientX / width));
    pendingNormY = Math.max(0, Math.min(1, event.clientY / height));
    if (pointerRaf !== 0) return;
    pointerRaf = window.requestAnimationFrame(() => {
      pointerRaf = 0;
      stageController?.setPointer(pendingNormX, pendingNormY);
    });
  },
  { passive: true },
);

scheduleLivingStage();

log.info("loska editorial runtime initialized", {
  version: runtime.buildVersion,
  canonical: runtime.canonicalOrigin,
});
