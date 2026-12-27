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
    dispose(): void;
  }

  const log = Logger.scope("ui:whispers");

  export function mount(options: MountOptions = {}): Controller {
    const doc = options.root ?? document;
    const triggers = Array.from(doc.querySelectorAll<HTMLButtonElement>("[data-whisper-id]"));
    const drawer = doc.querySelector<HTMLElement>("[data-whisper-drawer]");
    const iconEl = doc.querySelector<HTMLImageElement>("[data-whisper-icon]");
    const tagEl = doc.querySelector<HTMLElement>("[data-whisper-tag]");
    const titleEl = doc.querySelector<HTMLElement>("[data-whisper-title]");
    const bodyEl = doc.querySelector<HTMLElement>("[data-whisper-body]");
    const closeBtn = doc.querySelector<HTMLButtonElement>('[data-action="close-whisper"]');

    let currentId: string | null = null;
    let lastTrigger: HTMLButtonElement | null = null;

    const syncButtons = (): void => {
      for (const btn of triggers) {
        const active = btn.dataset.whisperId === currentId;
        btn.setAttribute("aria-expanded", String(active));
        btn.classList.toggle("is-discovered", active || btn.classList.contains("is-discovered"));
        btn.classList.toggle("is-active", active);
      }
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
      log.debug("Opened painting whisper", { id });
      return true;
    };

    const handlers = new Map<HTMLButtonElement, () => void>();
    for (const btn of triggers) {
      const id = btn.dataset.whisperId;
      if (!id) continue;
      const handler = (): void => {
        lastTrigger = btn;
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

    return {
      open,
      close,
      activeId() {
        return currentId;
      },
      dispose() {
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
