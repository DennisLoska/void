import type { Atmosphere } from "../domain/Atmosphere";
import { Logger } from "../core/Logger";

export namespace Stage {
  const log = Logger.scope("stage");

  export interface MountOptions {
    readonly container: HTMLElement;
    readonly initial: Atmosphere.State;
    readonly onStats?: (stats: Atmosphere.StageStats) => void;
  }

  export async function mount(options: MountOptions): Promise<Atmosphere.StageController> {
    let state = options.initial;
    const stats: Atmosphere.StageStats = {
      loaded: true,
      renderer: "canvas-fallback",
      fps: 0,
      avgFrameMs: 0,
      maxFrameMs: 0,
      paused: true,
    };
    log.debug("Mounted foundation stage stub", { theme: state.theme, lens: state.lens });
    options.onStats?.(stats);

    return {
      setAtmosphere(next) {
        state = next;
      },
      setScrollProgress() {
        // Replaced by PixiJS v8 engine in Issue #4.
      },
      setPointer() {
        // Replaced by PixiJS v8 engine in Issue #4.
      },
      getStats() {
        return stats;
      },
      dispose() {
        log.debug("Disposed foundation stage stub");
      },
    };
  }
}
