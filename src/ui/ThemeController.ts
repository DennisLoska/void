import { Logger } from "../core/Logger";
import { Store } from "../core/Store";
import { Atmosphere } from "../domain/Atmosphere";

export namespace ThemeController {
  export interface ThemeCopy {
    readonly label: "Night" | "Day";
    readonly icon: string;
    readonly ariaLabel: string;
    readonly pressed: boolean;
  }

  export interface LensCopy {
    readonly pressed: boolean;
    readonly ariaLabel: string;
    readonly rabbitLabel: string;
  }

  export interface MountOptions {
    readonly root?: Document;
    readonly onRabbitToggle?: (lens: Atmosphere.LensMode) => void;
  }

  export interface Controller {
    sync(state: Store.ClientState): void;
    dispose(): void;
  }

  const log = Logger.scope("ui:theme");

  export function isEditableTarget(target: EventTarget | null): boolean {
    if (!target || typeof target !== "object") return false;
    const candidate = target as {
      tagName?: unknown;
      isContentEditable?: unknown;
    };
    if (candidate.isContentEditable === true) return true;
    if (typeof candidate.tagName !== "string") return false;
    const tag = candidate.tagName.toUpperCase();
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }

  export function resolveThemeCopy(theme: Atmosphere.ThemeMode): ThemeCopy {
    if (theme === "day") {
      return Object.freeze({
        label: "Day",
        icon: "\u2600",
        ariaLabel: "Switch to night theme",
        pressed: true,
      });
    }
    return Object.freeze({
      label: "Night",
      icon: "\u263E",
      ariaLabel: "Switch to day theme",
      pressed: false,
    });
  }

  export function resolveLensCopy(lens: Atmosphere.LensMode): LensCopy {
    if (lens === "dreamcore") {
      return Object.freeze({
        pressed: true,
        ariaLabel: "Toggle violet starlight veil (active)",
        rabbitLabel: "Return to quiet night",
      });
    }
    return Object.freeze({
      pressed: false,
      ariaLabel: "Toggle violet starlight veil",
      rabbitLabel: "Follow the white rabbit",
    });
  }

  export function mount(options: MountOptions = {}): Controller {
    const doc = options.root ?? document;
    const themeButtons = Array.from(
      doc.querySelectorAll<HTMLButtonElement>('[data-action="toggle-theme"]'),
    );
    const lensButtons = Array.from(
      doc.querySelectorAll<HTMLButtonElement>('[data-action="toggle-lens"]'),
    );
    const rabbitButtons = Array.from(
      doc.querySelectorAll<HTMLButtonElement>('[data-action="follow-rabbit"]'),
    );

    const sync = (state: Store.ClientState): void => {
      const activeTheme: Atmosphere.ThemeMode =
        themeButtons.length > 0 ? state.theme : "night";
      doc.documentElement.dataset.theme = activeTheme;
      doc.documentElement.dataset.lens = state.lens;

      const themeCopy = resolveThemeCopy(activeTheme);
      for (const btn of themeButtons) {
        btn.setAttribute("aria-pressed", String(themeCopy.pressed));
        btn.setAttribute("aria-label", themeCopy.ariaLabel);
        const iconEl = btn.querySelector<HTMLElement>(".theme-icon");
        const labelEl = btn.querySelector<HTMLElement>(".theme-label");
        if (iconEl && iconEl.dataset.svgIcon !== "true") iconEl.textContent = themeCopy.icon;
        if (labelEl) labelEl.textContent = themeCopy.label;
      }

      const lensCopy = resolveLensCopy(state.lens);
      for (const btn of lensButtons) {
        btn.setAttribute("aria-pressed", String(lensCopy.pressed));
        btn.setAttribute("aria-label", lensCopy.ariaLabel);
      }

      for (const btn of rabbitButtons) {
        btn.setAttribute("aria-pressed", String(lensCopy.pressed));
        const textEl = btn.querySelector<HTMLElement>("[data-rabbit-text]");
        if (textEl) textEl.textContent = lensCopy.rabbitLabel;
      }
    };

    const toggleTheme = (): void => {
      const current = Store.get();
      const nextTheme = Atmosphere.toggleTheme(current.theme);
      Store.update({ theme: nextTheme });
      log.debug("Theme toggled", { theme: nextTheme });
    };

    const toggleLens = (): void => {
      const current = Store.get();
      const nextLens = Atmosphere.toggleLens(current.lens);
      Store.update({
        lens: nextLens,
        visitedRabbitHole: current.visitedRabbitHole || nextLens === "dreamcore",
      });
      options.onRabbitToggle?.(nextLens);
      log.debug("Lens toggled", { lens: nextLens });
    };

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;
      if (event.key === "r" || event.key === "R") {
        toggleLens();
      }
    };

    for (const btn of themeButtons) {
      btn.addEventListener("click", toggleTheme);
    }
    for (const btn of lensButtons) {
      btn.addEventListener("click", toggleLens);
    }
    for (const btn of rabbitButtons) {
      btn.addEventListener("click", toggleLens);
    }
    doc.addEventListener("keydown", onKeyDown);

    const unsubscribe = Store.subscribe(sync);
    sync(Store.get());

    return {
      sync,
      dispose() {
        unsubscribe();
        for (const btn of themeButtons) {
          btn.removeEventListener("click", toggleTheme);
        }
        for (const btn of lensButtons) {
          btn.removeEventListener("click", toggleLens);
        }
        for (const btn of rabbitButtons) {
          btn.removeEventListener("click", toggleLens);
        }
        doc.removeEventListener("keydown", onKeyDown);
      },
    };
  }
}
