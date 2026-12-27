import { WhispersData } from "../../data/whispers.data";
import { Logger } from "../core/Logger";

export namespace WhisperSecrets {
  export interface MountOptions {
    readonly root?: Document;
  }

  export interface Controller {
    open(id: string): boolean;
    close(): void;
    activeId(): string | null;
    discoveredCount(): number;
    dispose(): void;
  }

  const log = Logger.scope("ui:whispers");

  const SPIRAL_MANTRAS = [
    "in the beginning was the word",
    "lux in tenebris",
    "a still small voice",
    "wach bleiben im freien fall",
    "ordo ab chao",
    "soli deo gloria",
  ] as const;

  export function mount(options: MountOptions = {}): Controller {
    const doc = options.root ?? document;
    const win = doc.defaultView ?? (typeof window !== "undefined" ? window : null);
    const triggers = Array.from(doc.querySelectorAll<HTMLButtonElement>("[data-whisper-id]"));
    const drawer = doc.querySelector<HTMLElement>("[data-whisper-drawer]");
    const iconEl = doc.querySelector<HTMLImageElement>("[data-whisper-icon]");
    const tagEl = doc.querySelector<HTMLElement>("[data-whisper-tag]");
    const titleEl = doc.querySelector<HTMLElement>("[data-whisper-title]");
    const bodyEl = doc.querySelector<HTMLElement>("[data-whisper-body]");
    const closeBtn = doc.querySelector<HTMLButtonElement>('[data-action="close-whisper"]');
    const countEl = doc.querySelector<HTMLElement>("[data-relic-count]");
    const mantraEl = doc.querySelector<HTMLElement>("[data-spiral-mantra]");

    let currentId: string | null = null;
    let lastTrigger: HTMLButtonElement | null = null;
    let mantraIndex = 0;
    const discovered = new Set<string>();
    const sparkTimers = new Set<number>();

    const uniqueRelicTotal = new Set(
      triggers.map((btn) => btn.dataset.whisperId).filter((id): id is string => Boolean(id)),
    ).size;

    const syncDiscoveryCounter = (): void => {
      if (!countEl || uniqueRelicTotal === 0) return;
      countEl.textContent = `${discovered.size} / ${uniqueRelicTotal} relics awakened`;
      if (discovered.size >= 3 && doc.documentElement?.dataset) {
        doc.documentElement.dataset.relicsAwakened = "true";
      }
    };

    const pulseTrigger = (btn: HTMLButtonElement): void => {
      if (!btn.classList || typeof btn.classList.add !== "function") return;
      btn.classList.remove("is-sparking");
      btn.classList.add("is-sparking");
      if (win && typeof win.setTimeout === "function") {
        const timerId = win.setTimeout(() => {
          sparkTimers.delete(timerId);
          btn.classList.remove("is-sparking");
        }, 720);
        sparkTimers.add(timerId);
      }
    };

    const syncButtons = (): void => {
      for (const btn of triggers) {
        const id = btn.dataset.whisperId ?? "";
        const active = id === currentId;
        btn.setAttribute("aria-expanded", String(active));
        btn.classList.toggle("is-discovered", discovered.has(id) || active);
        btn.classList.toggle("is-active", active);
      }
      syncDiscoveryCounter();
    };

    const close = (restoreFocus = false): void => {
      if (currentId === null) return;
      currentId = null;

      // Move focus out of the drawer BEFORE setting aria-hidden="true" and inert so no
      // focused descendant is ever trapped inside a hidden region.
      const activeEl = doc.activeElement;
      const focusInsideDrawer = Boolean(
        drawer && activeEl && typeof drawer.contains === "function" && drawer.contains(activeEl),
      );
      if (restoreFocus || focusInsideDrawer) {
        if (lastTrigger && typeof lastTrigger.focus === "function") {
          lastTrigger.focus();
        } else if (activeEl && typeof (activeEl as HTMLElement).blur === "function") {
          (activeEl as HTMLElement).blur();
        }
      }

      if (drawer) {
        drawer.dataset.open = "false";
        drawer.setAttribute("aria-hidden", "true");
        drawer.setAttribute("inert", "");
      }
      if (closeBtn) {
        closeBtn.tabIndex = -1;
      }
      syncButtons();
    };

    const open = (id: string): boolean => {
      const whisper = WhispersData.findById(id);
      if (!whisper || !drawer) return false;

      if (currentId === id) {
        close(false);
        return false;
      }

      currentId = id;
      discovered.add(id);

      // Reveal the aria-live="polite" drawer BEFORE mutating text so assistive tech announces it.
      drawer.removeAttribute("inert");
      drawer.setAttribute("aria-hidden", "false");
      drawer.dataset.open = "true";
      if (closeBtn) {
        closeBtn.tabIndex = 0;
      }

      if (iconEl) {
        iconEl.src = whisper.sticker;
        iconEl.alt = "";
      }
      if (tagEl) tagEl.textContent = whisper.tag;
      if (titleEl) titleEl.textContent = whisper.caption;
      if (bodyEl) bodyEl.textContent = whisper.body;

      syncButtons();
      log.debug("Opened painting whisper", { id, discovered: discovered.size });
      return true;
    };

    const handlers = new Map<HTMLButtonElement, () => void>();
    for (const btn of triggers) {
      const id = btn.dataset.whisperId;
      if (!id) continue;
      const handler = (): void => {
        lastTrigger = btn;
        pulseTrigger(btn);
        if (btn.dataset.spiralCycle === "true" && mantraEl) {
          mantraIndex = (mantraIndex + 1) % SPIRAL_MANTRAS.length;
          mantraEl.textContent = SPIRAL_MANTRAS[mantraIndex] ?? SPIRAL_MANTRAS[0];
        }
        open(id);
      };
      handlers.set(btn, handler);
      btn.addEventListener("click", handler);
    }

    const onCloseClick = (): void => {
      close(true);
    };

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && currentId !== null) {
        close(true);
      }
    };

    closeBtn?.addEventListener("click", onCloseClick);
    doc.addEventListener("keydown", onKeyDown);
    syncDiscoveryCounter();

    return {
      open,
      close,
      activeId() {
        return currentId;
      },
      discoveredCount() {
        return discovered.size;
      },
      dispose() {
        for (const timerId of sparkTimers) {
          win?.clearTimeout?.(timerId);
        }
        sparkTimers.clear();
        for (const [btn, handler] of handlers.entries()) {
          btn.removeEventListener("click", handler);
        }
        handlers.clear();
        closeBtn?.removeEventListener("click", onCloseClick);
        doc.removeEventListener("keydown", onKeyDown);
      },
    };
  }
}
