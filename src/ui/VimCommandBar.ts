import { Logger } from "../core/Logger";
import { Store } from "../core/Store";
import { Atmosphere } from "../domain/Atmosphere";

export namespace VimCommandBar {
  export type CommandTone = "info" | "ok" | "error";

  export type CommandAction =
    | { readonly kind: "noop" }
    | { readonly kind: "message"; readonly tone: CommandTone; readonly text: string }
    | { readonly kind: "scroll"; readonly target: "top" | "bottom" | string; readonly text: string }
    | { readonly kind: "toggle-lens"; readonly text: string }
    | { readonly kind: "open-whisper"; readonly whisperId: string; readonly text: string }
    | { readonly kind: "navigate"; readonly href: string; readonly text: string };

  export interface MountOptions {
    readonly root?: Document;
    readonly onLensToggle?: (lens: Atmosphere.LensMode) => void;
    readonly onNavigate?: (href: string) => void;
    readonly toastMs?: number;
  }

  export interface Controller {
    open(): void;
    close(restoreFocus?: boolean): void;
    isOpen(): boolean;
    dispose(): void;
  }

  const log = Logger.scope("ui:vim");

  export const COMPLETIONS: readonly string[] = Object.freeze([
    "btw",
    "contact",
    "deep",
    "desert",
    "forest",
    "help",
    "home",
    "nvim",
    "ocean",
    "origins",
    "peaks",
    "privacy",
    "q",
    "q!",
    "rabbit",
    "shore",
    "stars",
    "top",
    "w",
    "wq",
  ]);

  export function executeCommand(rawInput: string): CommandAction {
    const clean = rawInput.trim().replace(/^:+/, "").trim();
    if (!clean) return { kind: "noop" };

    const cmd = clean.toLowerCase();

    if (cmd === "q" || cmd === "q!" || cmd === "qa" || cmd === "qa!" || cmd === "quit") {
      return {
        kind: "message",
        tone: "error",
        text: "E37: No write since last change. Close the screen and go climb a mountain.",
      };
    }

    if (cmd === "w" || cmd === "write") {
      return {
        kind: "message",
        tone: "ok",
        text: '"void.telendil.com" [readonly] written to memory.',
      };
    }

    if (cmd === "wq" || cmd === "wq!" || cmd === "x" || cmd === "x!") {
      return {
        kind: "message",
        tone: "ok",
        text: "Written. Now step back into real air.",
      };
    }

    if (cmd === "btw" || cmd === "nvim" || cmd === "neovim" || cmd === "vim") {
      return {
        kind: "message",
        tone: "ok",
        text: "I used to use Neovim, by the way. Now I orchestrate agents like a general.",
      };
    }

    if (cmd === "help" || cmd === "h" || cmd === "?") {
      return {
        kind: "message",
        tone: "info",
        text: "motions: j/k gg G Ctrl-d/u | :shore :origins :peaks :forest :desert :ocean :contact :stars :rabbit :privacy :btw :wq :q",
      };
    }

    if (cmd === "top" || cmd === "shore" || cmd === "0" || cmd === "1") {
      return { kind: "scroll", target: "top", text: "00 // the shore" };
    }

    if (cmd === "origins" || cmd === "workshop" || cmd === "eden" || cmd === "2") {
      return { kind: "scroll", target: "#origins", text: "+01 // between the void and the workshop" };
    }

    if (cmd === "peaks" || cmd === "ascent" || cmd === "mountain" || cmd === "ladder" || cmd === "3") {
      return { kind: "scroll", target: "#ascent", text: "+03 // cathedral peaks & jacob's ladder" };
    }

    if (cmd === "forest" || cmd === "ethos" || cmd === "thorns" || cmd === "4") {
      return { kind: "scroll", target: "#ethos", text: "+04 // through the thorny forest" };
    }

    if (cmd === "desert" || cmd === "worlds" || cmd === "books" || cmd === "5") {
      return { kind: "scroll", target: "#worlds", text: "+05 // the quiet desert" };
    }

    if (cmd === "ocean" || cmd === "depths" || cmd === "deep" || cmd === "dante" || cmd === "$" || cmd === "6") {
      return { kind: "scroll", target: "#depths", text: "-06 // e quindi uscimmo a riveder le stelle" };
    }

    if (cmd === "contact" || cmd === "mail" || cmd === "email") {
      return { kind: "scroll", target: "#contact", text: "codefree@proton.me // inbox open" };
    }

    if (cmd === "stars" || cmd === "veil" || cmd === "lens" || cmd === "ascii") {
      return { kind: "toggle-lens", text: "toggled violet starlight veil" };
    }

    if (cmd === "rabbit" || cmd === "whisper") {
      return { kind: "open-whisper", whisperId: "spiral-center", text: "followed the white rabbit" };
    }

    if (cmd === "privacy") {
      return { kind: "navigate", href: "/privacy", text: "opening /privacy..." };
    }

    if (cmd === "home" || cmd === "path") {
      return { kind: "navigate", href: "/", text: "returning to the path..." };
    }

    if (cmd === "set nu" || cmd === "set number" || cmd === "set rnu" || cmd === "set relativenumber") {
      return { kind: "message", tone: "info", text: "no line numbers in the void." };
    }

    if (cmd === "42" || cmd === "gloria" || cmd === "soli deo gloria") {
      return { kind: "message", tone: "ok", text: "soli deo gloria." };
    }

    return {
      kind: "message",
      tone: "error",
      text: `E492: Not an editor command: ${clean}`,
    };
  }

  export function completePrefix(rawPrefix: string): string | null {
    const clean = rawPrefix.trim().replace(/^:+/, "").toLowerCase();
    if (!clean) return COMPLETIONS[0] ?? null;
    const match = COMPLETIONS.find((candidate) => candidate.startsWith(clean));
    return match ?? null;
  }

  export function mount(options: MountOptions = {}): Controller {
    const doc = options.root ?? document;
    const win = doc.defaultView ?? window;
    const toastMs = options.toastMs ?? 4800;

    let openState = false;
    let barEl: HTMLElement | null = null;
    let formEl: HTMLFormElement | null = null;
    let inputEl: HTMLInputElement | null = null;
    let statusEl: HTMLElement | null = null;
    let lastFocused: HTMLElement | null = null;
    let toastTimer: number | null = null;
    const history: string[] = [];
    let historyCursor = -1;

    const clearToastTimer = (): void => {
      if (toastTimer !== null) {
        win.clearTimeout(toastTimer);
        toastTimer = null;
      }
    };

    const getScrollBehavior = (): ScrollBehavior => {
      const prefersReduced =
        typeof win.matchMedia === "function" &&
        win.matchMedia("(prefers-reduced-motion: reduce)").matches;
      return prefersReduced ? "auto" : "smooth";
    };

    const showStatus = (text: string, tone: CommandTone): void => {
      ensureDom();
      if (!barEl || !statusEl) return;
      clearToastTimer();
      statusEl.textContent = text;
      statusEl.dataset.tone = tone;
      barEl.dataset.status = "true";
      barEl.hidden = false;
      toastTimer = win.setTimeout(() => {
        toastTimer = null;
        if (!barEl || !statusEl) return;
        barEl.dataset.status = "false";
        statusEl.textContent = "";
        if (!openState) {
          barEl.hidden = true;
        }
      }, toastMs);
    };

    const applyAction = (action: CommandAction): void => {
      if (action.kind === "noop") return;

      if (action.kind === "message") {
        showStatus(action.text, action.tone);
        return;
      }

      if (action.kind === "scroll") {
        const behavior = getScrollBehavior();
        if (action.target === "top") {
          win.scrollTo({ top: 0, behavior });
        } else if (action.target === "bottom") {
          const maxTop = Math.max(0, doc.documentElement.scrollHeight - win.innerHeight);
          win.scrollTo({ top: maxTop, behavior });
        } else {
          const targetEl = doc.querySelector<HTMLElement>(action.target);
          if (targetEl && typeof targetEl.scrollIntoView === "function") {
            targetEl.scrollIntoView({ behavior, block: "start" });
          } else {
            showStatus(`E492: Chamber not on this page: ${action.target}`, "error");
            return;
          }
        }
        showStatus(action.text, "ok");
        return;
      }

      if (action.kind === "toggle-lens") {
        const current = Store.get();
        const nextLens = Atmosphere.toggleLens(current.lens);
        Store.update({
          lens: nextLens,
          visitedRabbitHole: current.visitedRabbitHole || nextLens === "dreamcore",
        });
        options.onLensToggle?.(nextLens);
        showStatus(action.text, "ok");
        return;
      }

      if (action.kind === "open-whisper") {
        const trigger = doc.querySelector<HTMLButtonElement>(
          `[data-whisper-id="${action.whisperId}"]`,
        );
        if (trigger) {
          trigger.click();
          showStatus(action.text, "ok");
        } else {
          showStatus("no rabbit hole on this page.", "info");
        }
        return;
      }

      if (action.kind === "navigate") {
        showStatus(action.text, "info");
        if (options.onNavigate) {
          options.onNavigate(action.href);
        } else {
          win.location.assign(action.href);
        }
      }
    };

    const close = (restoreFocus = true): void => {
      if (!openState) return;
      openState = false;
      if (inputEl) {
        inputEl.value = "";
        inputEl.blur();
      }
      if (barEl) {
        barEl.dataset.open = "false";
        if (barEl.dataset.status !== "true") {
          barEl.hidden = true;
        }
      }
      if (restoreFocus && lastFocused && typeof lastFocused.focus === "function") {
        lastFocused.focus();
      }
      lastFocused = null;
      historyCursor = -1;
    };

    const onSubmit = (event: SubmitEvent): void => {
      event.preventDefault();
      if (!inputEl) return;
      const raw = inputEl.value;
      const trimmed = raw.trim();
      if (trimmed && history[history.length - 1] !== trimmed) {
        history.push(trimmed);
        if (history.length > 24) history.shift();
      }
      const action = executeCommand(raw);
      close(true);
      applyAction(action);
      log.debug("Executed Vim command", { command: trimmed, kind: action.kind });
    };

    const onInputKeyDown = (event: KeyboardEvent): void => {
      if (!inputEl) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close(true);
        return;
      }
      if (event.key === "Backspace" && inputEl.value.length === 0) {
        event.preventDefault();
        close(true);
        return;
      }
      if (event.key === "Tab") {
        event.preventDefault();
        const completed = completePrefix(inputEl.value);
        if (completed) inputEl.value = completed;
        return;
      }
      if (event.key === "ArrowUp" && history.length > 0) {
        event.preventDefault();
        historyCursor =
          historyCursor < 0 ? history.length - 1 : Math.max(0, historyCursor - 1);
        inputEl.value = history[historyCursor] ?? "";
        return;
      }
      if (event.key === "ArrowDown" && historyCursor >= 0) {
        event.preventDefault();
        historyCursor += 1;
        if (historyCursor >= history.length) {
          historyCursor = -1;
          inputEl.value = "";
        } else {
          inputEl.value = history[historyCursor] ?? "";
        }
      }
    };

    const ensureDom = (): void => {
      if (barEl) return;
      const rootEl = doc.createElement("aside");
      rootEl.className = "vim-cmdbar";
      rootEl.dataset.open = "false";
      rootEl.dataset.status = "false";
      rootEl.hidden = true;
      rootEl.setAttribute("aria-label", "Vim command prompt");

      const form = doc.createElement("form");
      form.className = "vim-cmdbar-form";
      form.setAttribute("autocomplete", "off");

      const sigil = doc.createElement("span");
      sigil.className = "vim-cmdbar-sigil";
      sigil.setAttribute("aria-hidden", "true");
      sigil.textContent = ":";

      const input = doc.createElement("input");
      input.className = "vim-cmdbar-input";
      input.type = "text";
      input.spellcheck = false;
      input.autocapitalize = "off";
      input.setAttribute("aria-label", "Ex command");
      input.placeholder = "help | shore | forest | ocean | stars | btw | q";

      const status = doc.createElement("p");
      status.className = "vim-cmdbar-status";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");

      form.append(sigil, input);
      rootEl.append(form, status);
      doc.body.appendChild(rootEl);

      form.addEventListener("submit", onSubmit);
      input.addEventListener("keydown", onInputKeyDown);

      barEl = rootEl;
      formEl = form;
      inputEl = input;
      statusEl = status;
    };

    const open = (): void => {
      ensureDom();
      if (!barEl || !inputEl) return;
      clearToastTimer();
      if (statusEl) {
        statusEl.textContent = "";
      }
      barEl.dataset.status = "false";
      if (!openState) {
        const active = doc.activeElement;
        lastFocused =
          active && typeof (active as HTMLElement).focus === "function"
            ? (active as HTMLElement)
            : null;
      }
      openState = true;
      historyCursor = -1;
      barEl.dataset.open = "true";
      barEl.hidden = false;
      inputEl.value = "";
      inputEl.focus();
    };

    return {
      open,
      close,
      isOpen: () => openState,
      dispose() {
        clearToastTimer();
        close(false);
        formEl?.removeEventListener("submit", onSubmit);
        inputEl?.removeEventListener("keydown", onInputKeyDown);
        barEl?.remove();
        barEl = null;
        formEl = null;
        inputEl = null;
        statusEl = null;
      },
    };
  }
}
