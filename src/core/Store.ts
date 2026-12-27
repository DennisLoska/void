import { LadderData } from "../../data/ladder.data";
import { SiteConfig } from "../../config/site.config";
import type { Atmosphere } from "../domain/Atmosphere";
import { Logger } from "./Logger";

export namespace Store {
  export interface ClientState {
    readonly theme: Atmosphere.ThemeMode;
    readonly lens: Atmosphere.LensMode;
    readonly ladderIndex: number;
    readonly visitedRabbitHole: boolean;
  }

  export type Listener = (state: ClientState) => void;

  const STORAGE_KEY = "loska.state.v1";
  const log = Logger.scope("store");

  const listeners = new Set<Listener>();
  let state: ClientState = createDefaultState();

  export function createDefaultState(): ClientState {
    return Object.freeze({
      theme: SiteConfig.DEFAULT_THEME,
      lens: SiteConfig.DEFAULT_LENS,
      ladderIndex: LadderData.INITIAL_TILE_INDEX,
      visitedRabbitHole: false,
    });
  }

  function safeStorage(): Storage | null {
    try {
      if (typeof globalThis.localStorage === "undefined") {
        return null;
      }
      return globalThis.localStorage;
    } catch {
      return null;
    }
  }

  export function hydrate(storage: Storage | null = safeStorage()): ClientState {
    const defaults = createDefaultState();
    if (!storage) {
      state = defaults;
      return state;
    }
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) {
        state = defaults;
        return state;
      }
      const parsed = JSON.parse(raw) as Partial<ClientState>;
      const theme: Atmosphere.ThemeMode =
        parsed.theme === "parchment" || parsed.theme === "night" ? parsed.theme : defaults.theme;
      const lens: Atmosphere.LensMode =
        parsed.lens === "dreamcore" || parsed.lens === "chiaroscuro"
          ? parsed.lens
          : defaults.lens;
      const ladderIndex =
        typeof parsed.ladderIndex === "number" &&
        Number.isInteger(parsed.ladderIndex) &&
        parsed.ladderIndex >= 0 &&
        parsed.ladderIndex < LadderData.TILES.length
          ? parsed.ladderIndex
          : defaults.ladderIndex;
      const visitedRabbitHole = Boolean(parsed.visitedRabbitHole);

      state = Object.freeze({ theme, lens, ladderIndex, visitedRabbitHole });
      log.debug("Hydrated frontend state", { theme, lens, ladderIndex });
      return state;
    } catch {
      log.warn("Ignored unreadable local storage state; restored defaults");
      state = defaults;
      return state;
    }
  }

  export function get(): ClientState {
    return state;
  }

  export function update(
    patch: Partial<ClientState>,
    storage: Storage | null = safeStorage(),
  ): ClientState {
    const next: ClientState = Object.freeze({
      theme: patch.theme ?? state.theme,
      lens: patch.lens ?? state.lens,
      ladderIndex: patch.ladderIndex ?? state.ladderIndex,
      visitedRabbitHole: patch.visitedRabbitHole ?? state.visitedRabbitHole,
    });

    const changed =
      next.theme !== state.theme ||
      next.lens !== state.lens ||
      next.ladderIndex !== state.ladderIndex ||
      next.visitedRabbitHole !== state.visitedRabbitHole;

    if (!changed) {
      return state;
    }

    state = next;
    if (storage) {
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        log.debug("Storage write skipped (quota or privacy mode)");
      }
    }

    for (const listener of listeners) {
      listener(state);
    }
    return state;
  }

  export function subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  export function reset(storage: Storage | null = safeStorage()): void {
    state = createDefaultState();
    listeners.clear();
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  }
}
