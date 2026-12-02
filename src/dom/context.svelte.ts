import { createContext } from "svelte";

export type ScreenHandle = { readonly title: string; focus: () => void };

export class StackModel {
  screens: Array<ScreenHandle> = $state.raw([]);
  readonly isRouted: boolean;
  readonly back: (depth: number) => void;
  readonly push: (value: string | number) => void;
  readonly urlAt: (depth: number) => URL | undefined;

  constructor(options: {
    isRouted: boolean;
    back: (depth: number) => void;
    push: (value: string | number) => void;
    urlAt: (depth: number) => URL | undefined;
  }) {
    this.isRouted = options.isRouted;
    this.back = options.back;
    this.push = options.push;
    this.urlAt = options.urlAt;
  }

  get depth(): number {
    return this.screens.length - 1;
  }

  add(screen: ScreenHandle): () => void {
    this.screens = [...this.screens, screen];
    return () => {
      this.screens = this.screens.filter((candidate) => candidate !== screen);
    };
  }

  depthOf(screen: ScreenHandle): number {
    return this.screens.indexOf(screen);
  }
}

export type TabHandle = {
  readonly title: string;
  readonly symbol: string | undefined;
  readonly badge: string | number | undefined;
  readonly role: "search" | undefined;
  readonly value: string | number;
  readonly group: string | undefined;
  readonly id: string;
};

export class TabsModel {
  tabs: Array<TabHandle> = $state.raw([]);
  readonly selected: () => string | number | undefined;
  readonly select: (value: string | number) => void;
  readonly id: string;

  constructor(options: {
    id: string;
    selected: () => string | number | undefined;
    select: (value: string | number) => void;
  }) {
    this.id = options.id;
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
export const [getTabGroup, setTabGroup, hasTabGroup] = createContext<{
  readonly title: string;
}>();
export const [getScreen, setScreen, hasScreen] = createContext<{
  readonly hasBack: boolean;
}>();
export const [, setMenu, hasMenu] = createContext<{ readonly isMenu: true }>();
