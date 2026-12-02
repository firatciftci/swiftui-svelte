const base = `:host { box-sizing: border-box; font: inherit; }
:host([hidden]) { display: none !important; }`;

export function sheet(text: string): CSSStyleSheet {
  const styles = new CSSStyleSheet();
  styles.replaceSync(`${base}\n${text}`);
  return styles;
}

export function shadowOf(
  element: HTMLElement,
  styles: CSSStyleSheet,
  ...children: Array<Node>
): ShadowRoot {
  const root = element.attachShadow({ mode: "open" });
  root.adoptedStyleSheets = [styles];
  root.append(...children);
  return root;
}

export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string> = {},
  ...children: Array<Node>
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes))
    element.setAttribute(name, value);
  element.append(...children);
  return element;
}

export function isReducedMotion(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}
