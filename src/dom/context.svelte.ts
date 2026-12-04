import type { Snippet } from "svelte";
import { createContext } from "svelte";
import type { NativeElements } from "../elements.ts";
import type { IconName } from "../icons/types.ts";

export function pathOf(url: URL): string {
  return `/${url.pathname.replace(/^\/+/, "")}${url.search}${url.hash}`;
}

export type ScreenHandle = {
  readonly title: string;
  readonly column?: number;
  focus: () => void;
};

export type Below = { readonly title: string; back: () => void };

type StackOptions = {
  back: (depth: number) => void;
  push: (value: string | number, from: number) => void;
  urlAt: (depth: number) => URL | undefined;
  top: () => number | undefined;
  below?: () => Below | null;
};

export function compare(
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
  readonly push: (value: string | number, from: number) => void;
  readonly urlAt: (depth: number) => URL | undefined;
  readonly below: () => Below | null;

  constructor(options: StackOptions) {
    this.back = options.back;
    this.push = options.push;
    this.urlAt = options.urlAt;
    this.#top = options.top;
    this.below = options.below ?? (() => null);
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

  nodeOf(screen: ScreenHandle): Element | undefined {
    return this.#nodes.get(screen);
  }

  depthOf(screen: ScreenHandle): number {
    return this.screens.indexOf(screen);
  }

  at(depth: number): ScreenHandle | undefined {
    return this.screens[depth];
  }
}

export type Landmark = "navigation" | "main" | undefined;

type Presenter = { readonly isOpen: boolean };

export class SplitModel extends StackModel {
  readonly landmark: (depth: number) => Landmark;
  readonly presenter: Presenter | null;
  columns: Array<Element> | null = $state.raw(null);

  constructor(
    options: StackOptions & {
      landmark: (depth: number) => Landmark;
      presenter: Presenter | null;
    },
  ) {
    super(options);
    this.landmark = options.landmark;
    this.presenter = options.presenter;
  }

  observe(container: Element): () => void {
    const update = (): void => {
      this.columns = [...container.children];
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(container, { childList: true });
    return () => {
      observer.disconnect();
    };
  }

  override depthOf(screen: ScreenHandle): number {
    if (this.columns == null) return screen.column ?? super.depthOf(screen);
    const node = this.nodeOf(screen);
    return node == null ? -1 : this.columns.indexOf(node);
  }

  override at(depth: number): ScreenHandle | undefined {
    return this.screens.find((screen) => this.depthOf(screen) === depth);
  }

  columnOf(node: Element): number {
    return this.columns?.findIndex((column) => column.contains(node)) ?? -1;
  }
}

function points(value: unknown): string | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? `${String(value)}px`
    : null;
}

export function columnStyle(
  width: NativeElements["sn-screen"]["columnwidth"],
  style: string | null | undefined,
): string | null | undefined {
  const fixed = points(width);
  const sizes =
    fixed != null
      ? { width: fixed, min: fixed, max: fixed }
      : width != null && typeof width === "object"
        ? {
            width: points(width.ideal ?? 320),
            min: points(width.min),
            max: points(width.max),
          }
        : {};
  const declarations = Object.entries(sizes)
    .filter(([, size]) => size != null)
    .map(([name, size]) => `--sn-column-${name}: ${String(size)}`);
  if (declarations.length === 0) return style;
  return [
    ...declarations,
    ...(style == null || style === "" ? [] : [style]),
  ].join("; ");
}

export type TabHandle = {
  readonly title: string;
  readonly icon: IconName | undefined;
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

export class EditMode {
  active = $state(false);
}

const [getEditMode, setEditMode, hasEditMode] = createContext<EditMode>();

export { setEditMode };

export function editModeOf(): EditMode {
  return hasEditMode() ? getEditMode() : new EditMode();
}

export type Inspector = {
  readonly isColumn: boolean;
  readonly column: Snippet;
};

export class InspectorHost {
  current: Inspector | null = $state.raw(null);

  show(inspector: Inspector): () => void {
    this.current = inspector;
    return () => {
      if (this.current === inspector) this.current = null;
    };
  }
}

export const [getInspectorHost, setInspectorHost, hasInspectorHost] =
  createContext<InspectorHost>();
const [getPresenter, setPresenter, hasPresenter] = createContext<Presenter>();
export { setPresenter };
const [getStack, setStack, hasStack] = createContext<StackModel>();
export { hasStack, setStack };
export const [getTabs, setTabs] = createContext<TabsModel>();
export const [getScreen, setScreen, hasScreen] = createContext<{
  readonly hasBack: boolean;
  readonly isColumnBack: boolean;
  readonly isColumn: boolean;
  readonly depth: number;
  readonly isTop: boolean;
}>();
export const [, setMenu, hasMenu] = createContext<true>();
export const [getTimeline, setTimeline, hasTimeline] = createContext<{
  readonly date: Date;
}>();

export function presenterOf(): Presenter | null {
  return hasPresenter() ? getPresenter() : null;
}

export function stackOf(): StackModel | null {
  if (!hasStack()) return null;
  const stack = getStack();
  return stack instanceof SplitModel && stack.presenter !== presenterOf()
    ? null
    : stack;
}
