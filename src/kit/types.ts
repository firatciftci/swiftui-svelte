import type { Component, Snippet } from "svelte";
import type { Matchers, Params, Segment } from "./match.ts";

export type Data = Record<string, unknown>;

export type AppError = { message: string; [key: string]: unknown };

type MaybePromise<T> = T | Promise<T>;

export type LoadEvent<P extends Params = Params> = {
  params: P;
  url: URL;
  route: { id: string };
  fetch: typeof globalThis.fetch;
  parent: () => Promise<Data>;
  depends: (...keys: Array<string>) => void;
};

export type PageLoadEvent<P extends Params = Params> = LoadEvent<P>;

export type LayoutLoadEvent<P extends Params = Params> = LoadEvent<P>;

export type PageLoad<P extends Params = Params> = (
  event: PageLoadEvent<P>,
) => MaybePromise<Data | void>;

export type LayoutLoad<P extends Params = Params> = (
  event: LayoutLoadEvent<P>,
) => MaybePromise<Data | void>;

export type PageProps<P extends Params = Params, D extends Data = Data> = {
  data: D;
  params: P;
};

export type LayoutProps<
  P extends Params = Params,
  D extends Data = Data,
> = PageProps<P, D> & { children: Snippet };

export type Screen = {
  title: string;
  subtitle: string;
  backButtonHidden: boolean;
};

export type Level = {
  id: string;
  layout?: Component<LayoutProps>;
  load?: LayoutLoad;
  error?: Component<Record<string, never>>;
};

type PageDefinition = {
  component: Component<PageProps>;
  load?: PageLoad;
  presentation: "page" | "sheet" | "fullScreen";
};

export type RouteDefinition = {
  id: string;
  segments: Array<Segment>;
  levels: Array<Level>;
  page: PageDefinition;
};

export type NavigationEvent<P extends Params = Params> = {
  params: P;
  route: { id: string | null };
  url: URL;
};

export type ClientInit = () => MaybePromise<void>;

export type HandleClientError = (input: {
  error: unknown;
  event: NavigationEvent;
  status: number;
  message: string;
}) => MaybePromise<AppError | void>;

export type Definitions = {
  root: Level;
  routes: Array<RouteDefinition>;
  matchers: Matchers;
  hooks: { init?: ClientInit; handleError?: HandleClientError };
};

export type NavigateOptions = {
  replaceState?: boolean;
  state?: Data;
  invalidateAll?: boolean;
};

export type NavigationType = "enter" | "goto" | "link" | "popstate";

export type NavigationTarget = {
  url: URL;
  params: Params;
  route: { id: string | null };
};

export type Navigation = {
  from: NavigationTarget | null;
  to: NavigationTarget | null;
  type: NavigationType;
  willUnload: boolean;
  complete: Promise<void>;
};

export type HistoryEntry = NavigationTarget & { title: string };

export type BeforeNavigate = {
  from: NavigationTarget | null;
  to: NavigationTarget | null;
  type: NavigationType;
  willUnload: boolean;
  cancel: () => void;
};

export type AfterNavigate = {
  from: NavigationTarget | null;
  to: NavigationTarget | null;
  type: NavigationType;
  willUnload: boolean;
};

export type OnNavigate = AfterNavigate;

export type Page = {
  url: URL;
  params: Params;
  route: { id: string | null };
  status: number;
  error: AppError | null;
  data: Data;
  form: unknown;
  state: Data;
};

export type { Params } from "./match.ts";
