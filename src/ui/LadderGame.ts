import { LadderData } from "../../data/ladder.data";
import { Logger } from "../core/Logger";
import { Store } from "../core/Store";
import { Ascent } from "../domain/Ascent";

export namespace LadderGame {
  export interface MountOptions {
    readonly root?: Document | HTMLElement;
    readonly rng?: () => number;
  }

  export interface Controller {
    getState(): Ascent.State;
    step(forcedRoll?: number): Ascent.State;
    descend(): Ascent.State;
    reset(): Ascent.State;
    dispose(): void;
  }

  const log = Logger.scope("ui:ladder");

  export function formatStatusLine(state: Ascent.State): string {
    const rollText = state.lastRoll !== null ? ` · STEP +${state.lastRoll}` : "";
    if (state.lastOutcome === "snake") {
      return `${state.landedTile.code} -> ${state.currentTile.code} · ${state.landedTile.title.toUpperCase()}${rollText}`;
    }
    if (state.lastOutcome === "ladder") {
      return `${state.landedTile.code} -> ${state.currentTile.code} · ${state.landedTile.title.toUpperCase()}${rollText}`;
    }
    if (state.lastOutcome === "summit") {
      return `${state.currentTile.code} · ${state.currentTile.title.toUpperCase()} · COMPLETE`;
    }
    if (state.lastOutcome === "deep") {
      return `${state.currentTile.code} · ${state.currentTile.title.toUpperCase()} · DESCENT`;
    }
    return `${state.currentTile.code} · ${state.currentTile.title.toUpperCase()}${rollText}`;
  }

  export function formatReadoutMessage(state: Ascent.State): string {
    if (state.lastOutcome === "snake" || state.lastOutcome === "ladder") {
      return state.landedTile.message;
    }
    return state.currentTile.message;
  }

  export function mount(options: MountOptions = {}): Controller {
    const root = options.root ?? document;
    const rng = options.rng ?? Math.random;

    const tiles = Array.from(root.querySelectorAll<HTMLElement>("[data-ladder-tile]"));
    const statusEl = root.querySelector<HTMLElement>("[data-ladder-status]");
    const messageEl = root.querySelector<HTMLElement>("[data-ladder-message]");
    const turnsEl = root.querySelector<HTMLElement>("[data-ladder-turns]");
    const snakesEl = root.querySelector<HTMLElement>("[data-ladder-snakes]");
    const laddersEl = root.querySelector<HTMLElement>("[data-ladder-ladders]");

    const stepBtn = root.querySelector<HTMLButtonElement>('[data-action="ladder-step"]');
    const deepBtn = root.querySelector<HTMLButtonElement>('[data-action="ladder-deep"]');
    const resetBtn = root.querySelector<HTMLButtonElement>('[data-action="ladder-reset"]');

    let state = Ascent.createInitialState(Store.get().ladderIndex);

    const render = (): void => {
      for (const tileEl of tiles) {
        const idx = Number.parseInt(tileEl.dataset.ladderTile ?? "-1", 10);
        const active = idx === state.tileIndex;
        tileEl.classList.toggle("is-active", active);
        if (active) {
          tileEl.setAttribute("aria-current", "step");
        } else {
          tileEl.removeAttribute("aria-current");
        }
      }

      if (statusEl) statusEl.textContent = formatStatusLine(state);
      if (messageEl) messageEl.textContent = formatReadoutMessage(state);
      if (turnsEl) turnsEl.textContent = String(state.turns);
      if (snakesEl) snakesEl.textContent = String(state.snakesSurvived);
      if (laddersEl) laddersEl.textContent = String(state.laddersClimbed);
      if (stepBtn) stepBtn.disabled = state.reachedSummit;
    };

    const commit = (next: Ascent.State): Ascent.State => {
      state = next;
      Store.update({ ladderIndex: state.tileIndex });
      render();
      return state;
    };

    const doStep = (forcedRoll?: number): Ascent.State => {
      const roll = forcedRoll ?? Ascent.rollStep(rng);
      const next = Ascent.step(state, roll);
      log.debug("Pilgrim stepped", {
        roll,
        outcome: next.lastOutcome,
        tile: next.currentTile.code,
      });
      return commit(next);
    };

    const doDescend = (): Ascent.State => {
      const next = Ascent.descendIntoDeep(state);
      log.debug("Pilgrim entered the deep");
      return commit(next);
    };

    const doReset = (): Ascent.State => {
      const next = Ascent.createInitialState(LadderData.INITIAL_TILE_INDEX);
      log.debug("Pilgrim returned to shore");
      return commit(next);
    };

    const onStepClick = (): void => {
      doStep();
    };
    const onDeepClick = (): void => {
      doDescend();
    };
    const onResetClick = (): void => {
      doReset();
    };

    // Clicking directly on painted rungs along the organic spine lets visitors touch the art itself.
    const tileHandlers = new Map<HTMLElement, () => void>();
    for (const tileEl of tiles) {
      const idx = Number.parseInt(tileEl.dataset.ladderTile ?? "-1", 10);
      if (Number.isNaN(idx) || idx < 0) continue;
      const handler = (): void => {
        if (idx === 0) {
          doDescend();
        } else if (idx === LadderData.INITIAL_TILE_INDEX && state.reachedSummit) {
          doReset();
        } else if (idx > state.tileIndex) {
          const delta = Math.max(1, Math.min(3, idx - state.tileIndex));
          doStep(delta);
        } else {
          doStep();
        }
      };
      tileHandlers.set(tileEl, handler);
      tileEl.addEventListener("click", handler);
    }

    stepBtn?.addEventListener("click", onStepClick);
    deepBtn?.addEventListener("click", onDeepClick);
    resetBtn?.addEventListener("click", onResetClick);

    render();

    return {
      getState() {
        return state;
      },
      step: doStep,
      descend: doDescend,
      reset: doReset,
      dispose() {
        stepBtn?.removeEventListener("click", onStepClick);
        deepBtn?.removeEventListener("click", onDeepClick);
        resetBtn?.removeEventListener("click", onResetClick);
        for (const [tileEl, handler] of tileHandlers.entries()) {
          tileEl.removeEventListener("click", handler);
        }
        tileHandlers.clear();
      },
    };
  }
}
