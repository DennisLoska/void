import type { LoskaPerfSnapshot } from "../env";
import { Logger } from "./Logger";

export namespace Telemetry {
  const log = Logger.scope("telemetry");

  let longTasks = 0;
  let maxLongTaskMs = 0;
  let cls = 0;
  let lcpMs = 0;
  let stageLoaded = false;
  let stageFps = 0;
  let stageFrameAvgMs = 0;
  let stageFrameMaxMs = 0;

  function publish(): void {
    if (typeof window === "undefined") return;
    window.__LOSKA_PERF__ = snapshot();
  }

  export function snapshot(): LoskaPerfSnapshot {
    return Object.freeze({
      longTasks,
      maxLongTaskMs,
      cls,
      lcpMs,
      stageLoaded,
      stageFps,
      stageFrameAvgMs,
      stageFrameMaxMs,
    });
  }

  export function recordStageStats(stats: {
    loaded: boolean;
    fps: number;
    avgFrameMs: number;
    maxFrameMs: number;
  }): void {
    stageLoaded = stats.loaded;
    stageFps = Math.round(stats.fps * 10) / 10;
    stageFrameAvgMs = Math.round(stats.avgFrameMs * 100) / 100;
    stageFrameMaxMs = Math.round(stats.maxFrameMs * 100) / 100;
    publish();
  }

  export function start(): () => void {
    publish();
    if (typeof PerformanceObserver === "undefined") {
      return () => {};
    }

    const observers: PerformanceObserver[] = [];

    const tryObserve = (
      type: string,
      handler: (entries: readonly PerformanceEntry[]) => void,
    ): void => {
      try {
        const observer = new PerformanceObserver((list) => {
          handler(list.getEntries());
          publish();
        });
        observer.observe({ type, buffered: true });
        observers.push(observer);
      } catch {
        // Unsupported entryType in current browser engine.
      }
    };

    tryObserve("longtask", (entries) => {
      for (const entry of entries) {
        longTasks += 1;
        if (entry.duration > maxLongTaskMs) {
          maxLongTaskMs = Math.round(entry.duration * 100) / 100;
        }
      }
      if (maxLongTaskMs > 50) {
        log.debug("Observed long task", { longTasks, maxLongTaskMs });
      }
    });

    tryObserve("layout-shift", (entries) => {
      for (const entry of entries) {
        const shift = entry as PerformanceEntry & { value?: number; hadRecentInput?: boolean };
        if (!shift.hadRecentInput && typeof shift.value === "number") {
          cls = Math.round((cls + shift.value) * 10000) / 10000;
        }
      }
    });

    tryObserve("largest-contentful-paint", (entries) => {
      const last = entries[entries.length - 1];
      if (last) {
        lcpMs = Math.round(last.startTime * 100) / 100;
      }
    });

    return () => {
      for (const observer of observers) {
        observer.disconnect();
      }
    };
  }

  export function reset(): void {
    longTasks = 0;
    maxLongTaskMs = 0;
    cls = 0;
    lcpMs = 0;
    stageLoaded = false;
    stageFps = 0;
    stageFrameAvgMs = 0;
    stageFrameMaxMs = 0;
    publish();
  }
}
