import { make, shadowOf, sheet } from "./sheets.ts";

const listSheet = sheet(`:host {
  display: block;
  min-block-size: 100%;
  padding: 0.5rem 0 1.5rem;
  background: var(--sn-grouped);
  color: var(--sn-label);
}`);

const sectionSheet = sheet(`:host {
  display: block;
  margin: 1.25rem 1rem 0;
}
.header, .footer {
  padding: 0.5rem 1rem 0.375rem;
  font-size: 0.8125rem;
  color: var(--sn-secondary-label);
}
.header { text-transform: uppercase; }
.footer { padding: 0.375rem 1rem 0; text-transform: none; }
.header:empty, .footer:empty { display: none; }
.card {
  overflow: hidden;
  border-radius: 0.625rem;
  background: var(--sn-secondary-grouped);
}
::slotted(*) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-block-size: 2.75rem;
  padding: 0.5rem 1rem;
  color: var(--sn-label);
  font-size: 1rem;
  text-decoration: none;
}
::slotted(*:not(:first-child)) { border-block-start: 0.5px solid var(--sn-separator); }
::slotted(button) {
  inline-size: 100%;
  border: 0;
  background: none;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
::slotted(a:hover), ::slotted(button:hover) { background: var(--sn-fill); }`);

export class SnList extends HTMLElement {
  constructor() {
    super();
    shadowOf(this, listSheet, make("slot"));
  }

  connectedCallback(): void {
    if (!this.hasAttribute("role")) this.setAttribute("role", "list");
  }
}

export class SnSection extends HTMLElement {
  static observedAttributes = ["header", "footer"];

  #header = make("div", { class: "header" });
  #footer = make("div", { class: "footer" });

  constructor() {
    super();
    shadowOf(
      this,
      sectionSheet,
      this.#header,
      make("div", { class: "card" }, make("slot")),
      this.#footer,
    );
  }

  #render(): void {
    this.#header.textContent = this.getAttribute("header") ?? "";
    this.#footer.textContent = this.getAttribute("footer") ?? "";
  }

  connectedCallback(): void {
    if (!this.hasAttribute("role")) this.setAttribute("role", "group");
    this.#render();
  }

  attributeChangedCallback(): void {
    this.#render();
  }
}
