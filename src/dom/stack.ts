import { isReducedMotion, make, shadowOf, sheet } from "./sheets.ts";

const EASING = "cubic-bezier(0.32, 0.72, 0, 1)";
const DURATION = 350;
const PARALLAX = "-30%";

type Direction = "push" | "pop" | "none";

const stackSheet = sheet(`:host {
  position: relative;
  display: block;
  block-size: 100%;
  overflow: hidden;
  isolation: isolate;
}`);

const screenSheet = sheet(`:host {
  position: absolute;
  inset: 0;
  display: block;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--sn-grouped);
  color: var(--sn-label);
  outline: none;
}
header {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  min-block-size: 2.75rem;
  padding-inline: 0.25rem 1rem;
  background: var(--sn-background);
  border-block-end: 0.5px solid var(--sn-separator);
}
.back {
  display: none;
  align-items: center;
  min-block-size: 2.75rem;
  min-inline-size: 2.75rem;
  border: 0;
  background: none;
  color: var(--sn-tint);
  font: inherit;
  font-size: 1rem;
  cursor: pointer;
}
:host([data-depth]:not([data-depth="0"])) .back { display: inline-flex; }
.back::before {
  content: "";
  inline-size: 0.5rem;
  block-size: 0.5rem;
  border-inline-start: 2px solid currentColor;
  border-block-end: 2px solid currentColor;
  transform: rotate(45deg);
  margin-inline-start: 0.5rem;
}
h1 {
  flex: 1;
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 600;
  text-align: center;
  padding-inline-end: 2.75rem;
}
:host([data-depth]:not([data-depth="0"])) h1 { padding-inline-end: 0; }`);

export class SnStack extends HTMLElement {
  #entries: Array<SnScreen> = [];
  #scheduled = false;
  #observer = new MutationObserver(() => {
    this.#schedule();
  });
  #onPopState = (): void => {
    this.#schedule();
  };

  #onClick = (event: MouseEvent): void => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest("a[href]");
    if (
      !(link instanceof HTMLAnchorElement) ||
      link.closest("sn-stack") !== this
    )
      return;
    const href = link.getAttribute("href") ?? "";
    if (!href.startsWith("#")) return;
    const screen = this.#screen(decodeURIComponent(href.slice(1)));
    if (screen == null) return;
    event.preventDefault();
    history.pushState(null, "", `#${screen.id}`);
    this.#schedule();
  };

  constructor() {
    super();
    shadowOf(this, stackSheet, make("slot"));
  }

  #schedule(): void {
    if (this.#scheduled) return;
    this.#scheduled = true;
    queueMicrotask(() => {
      this.#scheduled = false;
      this.#update();
    });
  }

  #screens(): Array<SnScreen> {
    const screens: Array<SnScreen> = [];
    this.querySelectorAll("sn-screen").forEach((screen) => {
      if (screen instanceof SnScreen && screen.closest("sn-stack") === this)
        screens.push(screen);
    });
    return screens;
  }

  #screen(id: string): SnScreen | null {
    if (id === "") return null;
    return this.#screens().find((screen) => screen.id === id) ?? null;
  }

  #update(): void {
    const screens = this.#screens();
    const [root] = screens;
    if (root == null) {
      this.#entries = [];
      return;
    }
    const before = this.#entries.at(-1);
    this.#entries = this.#entries.filter((entry) => screens.includes(entry));
    if (this.#entries[0] !== root) this.#entries = [root];
    const hash = decodeURIComponent(location.hash.slice(1));
    const target = hash === "" ? root : this.#screen(hash);
    let direction: Direction = "none";
    if (target != null && target !== this.#entries.at(-1)) {
      const index = this.#entries.indexOf(target);
      if (index === -1) {
        this.#entries.push(target);
        direction = "push";
      } else {
        this.#entries = this.#entries.slice(0, index + 1);
        direction = "pop";
      }
    }
    this.#render(screens, before, direction);
  }

  #render(
    screens: Array<SnScreen>,
    before: SnScreen | undefined,
    direction: Direction,
  ): void {
    const after = this.#entries.at(-1);
    const leaving =
      before != null &&
      before !== after &&
      direction !== "none" &&
      screens.includes(before)
        ? before
        : null;
    for (const screen of screens) {
      if (screen === leaving) continue;
      const depth = this.#entries.indexOf(screen);
      screen.hidden = screen !== after;
      if (depth === -1) delete screen.dataset.depth;
      else screen.dataset.depth = String(depth);
    }
    if (after == null) return;
    after.hidden = false;
    after.focus({ preventScroll: true });
    if (leaving == null) return;
    delete leaving.dataset.depth;
    this.#transition(leaving, after, direction);
  }

  #transition(
    leaving: SnScreen,
    entering: SnScreen,
    direction: Direction,
  ): void {
    if (isReducedMotion()) {
      leaving.hidden = true;
      return;
    }
    const isPushing = direction === "push";
    const options = { duration: DURATION, easing: EASING };
    leaving
      .animate(
        [
          { transform: "translateX(0)" },
          {
            transform: isPushing
              ? `translateX(${PARALLAX})`
              : "translateX(100%)",
          },
        ],
        options,
      )
      .addEventListener("finish", () => {
        if (this.#entries.at(-1) !== leaving) leaving.hidden = true;
      });
    entering.animate(
      [
        {
          transform: isPushing ? "translateX(100%)" : `translateX(${PARALLAX})`,
        },
        { transform: "translateX(0)" },
      ],
      options,
    );
  }

  connectedCallback(): void {
    this.#observer.observe(this, { childList: true, subtree: true });
    addEventListener("popstate", this.#onPopState);
    this.addEventListener("click", this.#onClick);
    this.#schedule();
  }

  disconnectedCallback(): void {
    this.#observer.disconnect();
    removeEventListener("popstate", this.#onPopState);
    this.removeEventListener("click", this.#onClick);
  }
}

export class SnScreen extends HTMLElement {
  static observedAttributes = ["heading"];

  #title = make("h1");
  #back = make("button", { class: "back", "aria-label": "Back" });

  constructor() {
    super();
    shadowOf(
      this,
      screenSheet,
      make("header", {}, this.#back, this.#title),
      make("slot"),
    );
    this.#back.addEventListener("click", () => {
      history.back();
    });
  }

  #render(): void {
    const heading = this.getAttribute("heading") ?? "";
    this.#title.textContent = heading;
    this.setAttribute("aria-label", heading);
  }

  connectedCallback(): void {
    if (!this.hasAttribute("tabindex")) this.tabIndex = -1;
    if (!this.hasAttribute("role")) this.setAttribute("role", "region");
    this.#render();
  }

  attributeChangedCallback(): void {
    this.#render();
  }
}
