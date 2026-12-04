import { createContext } from "svelte";

export function pathOf(url: URL): string {
  return `/${url.pathname.replace(/^\/+/, "")}${url.search}${url.hash}`;
}

export type ScreenHandle = { readonly title: string; focus: () => void };

function compare(
  left: Element | undefined,
  right: Element | undefined,
): number {
  if (left == null || right == null || left === right) return 0;
  return left.compareDocumentPosition(right) & Node.DOCUMENT_POSITION_FOLLOWING
    ? -1
    : 1;
}

export class StackModel {
  readonly #top: () => number | undefined;
  readonly #nodes = new WeakMap<ScreenHandle, Element>();
  screens: Array<ScreenHandle> = $state.raw([]);
  readonly back: (depth: number) => void;
  readonly push: (value: string | number) => void;
  readonly urlAt: (depth: number) => URL | undefined;

  constructor(options: {
    back: (depth: number) => void;
    push: (value: string | number) => void;
    urlAt: (depth: number) => URL | undefined;
    top: () => number | undefined;
  }) {
    this.back = options.back;
    this.push = options.push;
    this.urlAt = options.urlAt;
    this.#top = options.top;
  }

  get depth(): number {
    return this.screens.length - 1;
  }

  get top(): number {
    return this.#top() ?? this.depth;
  }

  add(screen: ScreenHandle): () => void {
    this.screens = [...this.screens, screen];
    return () => {
      this.screens = this.screens.filter((candidate) => candidate !== screen);
    };
  }

  place(screen: ScreenHandle, node: Element): void {
    this.#nodes.set(screen, node);
    const ordered = this.screens.toSorted((left, right) =>
      compare(this.#nodes.get(left), this.#nodes.get(right)),
    );
    if (ordered.some((candidate, index) => candidate !== this.screens[index]))
      this.screens = ordered;
  }

  depthOf(screen: ScreenHandle): number {
    return this.screens.indexOf(screen);
  }
}

export type TabHandle = {
  readonly title: string;
  readonly badge: string | number | undefined;
  readonly value: string | number;
  readonly id: string;
};

export class TabsModel {
  tabs: Array<TabHandle> = $state.raw([]);
  readonly selected: () => string | number | undefined;
  readonly select: (value: string | number) => void;

  constructor(options: {
    selected: () => string | number | undefined;
    select: (value: string | number) => void;
  }) {
    this.selected = options.selected;
    this.select = options.select;
  }

  get current(): string | number | undefined {
    return this.selected() ?? this.tabs[0]?.value;
  }

  add(tab: TabHandle): () => void {
    this.tabs = [...this.tabs, tab];
    return () => {
      this.tabs = this.tabs.filter((candidate) => candidate !== tab);
    };
  }

  position(tab: TabHandle): number {
    return this.tabs.indexOf(tab);
  }
}

export const [getStack, setStack, hasStack] = createContext<StackModel>();
export const [getTabs, setTabs] = createContext<TabsModel>();
export const [getScreen, setScreen, hasScreen] = createContext<{
  readonly hasBack: boolean;
}>();
export const [, setMenu, hasMenu] = createContext<true>();
