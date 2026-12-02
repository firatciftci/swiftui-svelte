import { make, shadowOf, sheet } from "./sheets.ts";

const tabsSheet = sheet(`:host {
  display: flex;
  flex-direction: column;
  block-size: 100dvh;
  overflow: hidden;
  color: var(--sn-label);
}
.panels {
  position: relative;
  flex: 1;
  min-block-size: 0;
  overflow: hidden;
}
::slotted(sn-tab) {
  display: block;
  block-size: 100%;
  overflow-y: auto;
}
.bar {
  display: flex;
  padding: 0.375rem 0.5rem calc(env(safe-area-inset-bottom, 0px) + 0.375rem);
  background: var(--sn-background);
  border-block-start: 0.5px solid var(--sn-separator);
}
.bar button {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.125rem;
  min-block-size: 2.75rem;
  border: 0;
  background: none;
  color: var(--sn-secondary-label);
  font: inherit;
  font-size: 0.625rem;
  cursor: pointer;
}
.bar button sn-icon { font-size: 1.5rem; }
.bar button[aria-selected="true"] { color: var(--sn-tint); }
.bar button:focus-visible { outline: 2px solid var(--sn-tint); outline-offset: -2px; }`);

const tabSheet = sheet(`:host {
  display: block;
  block-size: 100%;
  overflow-y: auto;
}`);

function tabsOf(tabs: SnTabs): Array<SnTab> {
  const found: Array<SnTab> = [];
  tabs.querySelectorAll(":scope > sn-tab").forEach((child) => {
    if (child instanceof SnTab) found.push(child);
  });
  return found;
}

function valueOf(tab: SnTab): string {
  return tab.getAttribute("value") ?? tab.getAttribute("label") ?? "";
}

function keyOf(tab: SnTab): string {
  return [
    valueOf(tab),
    tab.getAttribute("label") ?? "",
    tab.getAttribute("icon") ?? "",
  ].join("\n");
}

export class SnTab extends HTMLElement {
  constructor() {
    super();
    shadowOf(this, tabSheet, make("slot"));
  }

  connectedCallback(): void {
    if (!this.hasAttribute("role")) this.setAttribute("role", "tabpanel");
  }
}

export class SnTabs extends HTMLElement {
  static observedAttributes = ["value"];

  #bar = make("nav", { class: "bar", role: "tablist" });
  #observer = new MutationObserver(() => {
    this.#render();
  });

  constructor() {
    super();
    shadowOf(
      this,
      tabsSheet,
      make("div", { class: "panels" }, make("slot")),
      this.#bar,
    );
    this.#bar.addEventListener("click", (event) => {
      const button =
        event.target instanceof Element ? event.target.closest("button") : null;
      const value = button?.dataset.value;
      if (value != null) this.#select(value);
    });
    this.#bar.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      const tabs = tabsOf(this);
      const index = tabs.findIndex((tab) => valueOf(tab) === this.#selected());
      const step = event.key === "ArrowRight" ? 1 : -1;
      const next = tabs.at((index + step + tabs.length) % tabs.length);
      if (next == null) return;
      event.preventDefault();
      this.#select(valueOf(next));
      this.#bar
        .querySelector<HTMLButtonElement>('[aria-selected="true"]')
        ?.focus();
    });
  }

  #selected(): string {
    const tabs = tabsOf(this);
    const requested = this.getAttribute("value");
    if (tabs.some((tab) => valueOf(tab) === requested)) return requested ?? "";
    return tabs[0] == null ? "" : valueOf(tabs[0]);
  }

  #select(value: string): void {
    if (value === this.#selected()) return;
    this.setAttribute("value", value);
    this.dispatchEvent(new Event("change", { bubbles: true }));
  }

  #render(): void {
    const selected = this.#selected();
    const tabs = tabsOf(this);
    for (const tab of tabs) tab.hidden = valueOf(tab) !== selected;
    const buttons: Array<HTMLButtonElement> = [];
    this.#bar.querySelectorAll("button").forEach((button) => {
      buttons.push(button);
    });
    const isStale =
      buttons.length !== tabs.length ||
      tabs.some((tab, index) => buttons[index]?.dataset.key !== keyOf(tab));
    if (isStale)
      this.#bar.replaceChildren(...tabs.map((tab) => this.#buttonFor(tab)));
    const current = this.#bar.querySelectorAll("button");
    for (const button of current) {
      const isSelected = button.dataset.value === selected;
      button.setAttribute("aria-selected", String(isSelected));
      button.setAttribute("tabindex", isSelected ? "0" : "-1");
    }
  }

  #buttonFor(tab: SnTab): HTMLButtonElement {
    const value = valueOf(tab);
    const button = make(
      "button",
      { role: "tab" },
      ...this.#iconOf(tab),
      document.createTextNode(tab.getAttribute("label") ?? value),
    );
    button.dataset.value = value;
    button.dataset.key = keyOf(tab);
    return button;
  }

  #iconOf(tab: SnTab): Array<Node> {
    const name = tab.getAttribute("icon");
    if (name == null) return [];
    const icon = document.createElement("sn-icon");
    icon.setAttribute("name", name);
    return [icon];
  }

  get value(): string {
    return this.#selected();
  }

  set value(next: string) {
    this.setAttribute("value", next);
  }

  connectedCallback(): void {
    this.#observer.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["label", "icon", "value"],
    });
    this.#render();
  }

  disconnectedCallback(): void {
    this.#observer.disconnect();
  }

  attributeChangedCallback(): void {
    this.#render();
  }
}
