import { CuriositiesData } from "../../data/curiosities.data";
import { Logger } from "../core/Logger";

export namespace CuriosityDrawer {
  export interface Controller {
    getCategory(): CuriositiesData.Category;
    setCategory(category: CuriositiesData.Category): void;
    dispose(): void;
  }

  const log = Logger.scope("ui:curiosities");
  const VALID_CATEGORIES = new Set<string>(CuriositiesData.CATEGORIES.map((c) => c.id));

  export function isCategory(value: string | undefined): value is CuriositiesData.Category {
    return typeof value === "string" && VALID_CATEGORIES.has(value);
  }

  export function matchesFilter(
    itemCategory: string | undefined,
    activeFilter: CuriositiesData.Category,
  ): boolean {
    if (activeFilter === "all") return true;
    return itemCategory === activeFilter;
  }

  export function mount(root: Document | HTMLElement = document): Controller {
    const buttons = Array.from(
      root.querySelectorAll<HTMLButtonElement>("[data-curiosity-filters] [data-filter]"),
    );
    const cards = Array.from(
      root.querySelectorAll<HTMLElement>("[data-curiosity-grid] [data-curiosity-category]"),
    );
    const countEl = root.querySelector<HTMLElement>("[data-curiosity-count]");

    let active: CuriositiesData.Category = "all";

    const apply = (category: CuriositiesData.Category): void => {
      active = category;
      let visibleCount = 0;

      for (const button of buttons) {
        const isCurrent = button.dataset.filter === category;
        button.setAttribute("aria-pressed", String(isCurrent));
      }

      for (const card of cards) {
        const visible = matchesFilter(card.dataset.curiosityCategory, category);
        card.hidden = !visible;
        if (visible) visibleCount += 1;
      }

      if (countEl) {
        countEl.textContent = `${visibleCount} ${visibleCount === 1 ? "note" : "notes"}`;
      }
    };

    const handlers = new Map<HTMLButtonElement, () => void>();
    for (const button of buttons) {
      const handler = (): void => {
        const next = button.dataset.filter;
        if (!isCategory(next)) return;
        apply(next);
        log.debug("Curiosity filter changed", { category: next });
      };
      handlers.set(button, handler);
      button.addEventListener("click", handler);
    }

    apply("all");

    return {
      getCategory() {
        return active;
      },
      setCategory(category) {
        apply(category);
      },
      dispose() {
        for (const [button, handler] of handlers) {
          button.removeEventListener("click", handler);
        }
        handlers.clear();
      },
    };
  }
}
