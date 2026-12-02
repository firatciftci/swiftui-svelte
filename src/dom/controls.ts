import { resolveIcon, svgOf } from "./icons.ts";
import { make, shadowOf, sheet } from "./sheets.ts";

const iconSheet = sheet(`:host {
  display: inline-block;
  inline-size: 1em;
  block-size: 1em;
  vertical-align: -0.125em;
  line-height: 0;
}
svg { inline-size: 100%; block-size: 100%; }`);

const toolbarSheet = sheet(`:host {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  color: var(--sn-tint);
}
::slotted(button) {
  min-block-size: 2.75rem;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}`);

const searchSheet = sheet(`:host {
  display: block;
  padding: 0.5rem 1rem;
}
.field {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  padding-inline: 0.5rem;
  border-radius: 0.625rem;
  background: var(--sn-fill);
  color: var(--sn-secondary-label);
}
::slotted(input) {
  flex: 1;
  min-block-size: 2.25rem;
  border: 0;
  background: none;
  color: var(--sn-label);
  font: inherit;
  outline: none;
}`);

const menuSheet = sheet(`:host { display: inline-block; }
.trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-block-size: 2.75rem;
  min-inline-size: 2.75rem;
  border: 0;
  background: none;
  color: var(--sn-tint);
  font-size: 1.25rem;
  cursor: pointer;
}
.menu {
  inset: auto;
  min-inline-size: 12rem;
  padding: 0.25rem;
  border: 0;
  border-radius: 0.75rem;
  background: var(--sn-secondary-grouped);
  color: var(--sn-label);
  box-shadow: 0 8px 30px rgb(0 0 0 / 0.2);
}
::slotted(button), ::slotted(a) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  inline-size: 100%;
  min-block-size: 2.75rem;
  padding-inline: 0.75rem;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: start;
  text-decoration: none;
  cursor: pointer;
}
::slotted(button:hover), ::slotted(a:hover) { background: var(--sn-fill); }`);

const labelSheet = sheet(`:host {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
}`);

const emptySheet = sheet(`:host {
  display: block;
  padding: 2rem 1.5rem;
  text-align: center;
  color: var(--sn-secondary-label);
}
.stack { display: flex; flex-direction: column; align-items: center; gap: 0.5rem; }
sn-icon { font-size: 2.5rem; }
h2 { margin: 0.5rem 0 0; font-size: 1.0625rem; font-weight: 600; color: var(--sn-label); }
p { margin: 0; font-size: 0.9375rem; }`);

export class SnIcon extends HTMLElement {
  static observedAttributes = ["name", "label"];

  #glyph = make("span");

  constructor() {
    super();
    shadowOf(this, iconSheet, this.#glyph);
  }

  #render(): void {
    const data = resolveIcon(this.getAttribute("name") ?? "");
    this.#glyph.replaceChildren(...(data == null ? [] : [svgOf(data)]));
    const label = this.getAttribute("label");
    if (label == null) return;
    this.setAttribute("role", "img");
    this.setAttribute("aria-label", label);
  }

  connectedCallback(): void {
    this.#render();
  }

  attributeChangedCallback(): void {
    this.#render();
  }
}

export class SnToolbar extends HTMLElement {
  constructor() {
    super();
    shadowOf(this, toolbarSheet, make("slot"));
  }

  connectedCallback(): void {
    if (!this.hasAttribute("role")) this.setAttribute("role", "toolbar");
  }
}

export class SnSearch extends HTMLElement {
  constructor() {
    super();
    const glyph = document.createElement("sn-icon");
    glyph.setAttribute("name", "search");
    shadowOf(
      this,
      searchSheet,
      make("div", { class: "field" }, glyph, make("slot")),
    );
  }
}

export class SnMenu extends HTMLElement {
  static observedAttributes = ["icon", "label"];

  #trigger = make("button", {
    class: "trigger",
    part: "trigger",
    popovertarget: "menu",
  });
  #glyph = document.createElement("sn-icon");

  constructor() {
    super();
    const menu = make(
      "div",
      { id: "menu", class: "menu", popover: "auto", role: "menu" },
      make("slot"),
    );
    this.#trigger.append(this.#glyph);
    shadowOf(this, menuSheet, this.#trigger, menu);
  }

  #render(): void {
    this.#glyph.setAttribute("name", this.getAttribute("icon") ?? "ellipsis");
    this.#trigger.setAttribute(
      "aria-label",
      this.getAttribute("label") ?? "More",
    );
  }

  connectedCallback(): void {
    this.#render();
  }

  attributeChangedCallback(): void {
    this.#render();
  }
}

export class SnLabel extends HTMLElement {
  static observedAttributes = ["icon"];

  #glyph = document.createElement("sn-icon");

  constructor() {
    super();
    shadowOf(this, labelSheet, this.#glyph, make("slot"));
  }

  attributeChangedCallback(): void {
    this.#glyph.setAttribute("name", this.getAttribute("icon") ?? "");
  }
}

export class SnEmpty extends HTMLElement {
  static observedAttributes = ["icon", "heading", "description"];

  #glyph = document.createElement("sn-icon");
  #heading = make("h2");
  #description = make("p");

  constructor() {
    super();
    shadowOf(
      this,
      emptySheet,
      make(
        "div",
        { class: "stack" },
        this.#glyph,
        this.#heading,
        this.#description,
        make("slot"),
      ),
    );
  }

  attributeChangedCallback(): void {
    this.#glyph.setAttribute("name", this.getAttribute("icon") ?? "");
    this.#heading.textContent = this.getAttribute("heading") ?? "";
    this.#description.textContent = this.getAttribute("description") ?? "";
  }
}
