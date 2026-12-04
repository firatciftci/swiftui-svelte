import type { Component } from "svelte";
import { createContext } from "svelte";
import { SvelteMap, SvelteSet, SvelteURL } from "svelte/reactivity";
import {
  hooks as appHooks,
  matchers,
  root,
  routes,
} from "virtual:sveltenative/routes";
import type { AnimationOptions } from "../elements.ts";
import type { Params } from "./match.ts";
import type {
  AfterNavigate,
  AppError,
  BeforeNavigate,
  Data,
  LayoutLoad,
  LayoutProps,
  Level,
  NavigateOptions,
  Navigation,
  NavigationEvent,
  NavigationTarget,
  NavigationType,
  OnNavigate,
  PageProps,
  RouteDefinition,
  Screen,
} from "./types.ts";
import { restorable, routePath } from "../app.ts";
import { withAnimation } from "../renderer.ts";
import { isHttpError, isRedirect, Redirect } from "./errors.ts";
import { resolveRoute } from "./match.ts";

const origin = "http://localhost";

export function appURL(path: string): SvelteURL {
  const url = new SvelteURL(`${origin}/${path}`);
  url.pathname = url.pathname.replace(/^\/+/, "/");
  return url;
}

export function redirectURL(location: string, from: URL): SvelteURL {
  const url = new SvelteURL(location, from);
  return appURL(url.pathname + url.search + url.hash);
}

export const hooks = {
  before: new SvelteSet<(navigation: BeforeNavigate) => void>(),
  after: new SvelteSet<(navigation: AfterNavigate) => void>(),
  onNavigate: new SvelteSet<(navigation: OnNavigate) => void | Promise<void>>(),
};

async function canNavigate(
  from: NavigationTarget | null,
  to: NavigationTarget | null,
  type: NavigationType,
): Promise<boolean> {
  const cancellation = { isCanceled: false };
  for (const callback of hooks.before) {
    callback({
      from,
      to,
      type,
      willUnload: false,
      cancel: () => {
        cancellation.isCanceled = true;
      },
    });
  }
  if (cancellation.isCanceled) return false;
  const pending: Array<Promise<void>> = [];
  for (const callback of hooks.onNavigate) {
    const result = callback({ from, to, type, willUnload: false });
    if (result instanceof Promise) pending.push(result);
  }
  await Promise.all(pending);
  return true;
}

function arrive(
  from: NavigationTarget | null,
  to: NavigationTarget | null,
  type: NavigationType,
): void {
  for (const callback of hooks.after) {
    callback({ from, to, type, willUnload: false });
  }
}

export type Layer =
  | {
      kind: "layout";
      component: Component<LayoutProps>;
      data: Data;
      params: Params;
    }
  | {
      kind: "page";
      component: Component<PageProps>;
      data: Data;
      params: Params;
    }
  | {
      kind: "error";
      component: Component<Record<string, never>> | undefined;
      status: number;
      message: string;
    };

export type View = {
  status: number;
  error: AppError | null;
  steps: Array<Data>;
  chain: Array<Layer>;
};

const emptyView: View = { status: 200, error: null, steps: [], chain: [] };

export type RootLoad =
  | { kind: "loaded"; data: Data; deps: Set<string>; url: URL | null }
  | { kind: "redirect"; redirect: Redirect }
  | { kind: "failed"; view: View };

const redirectLimit = 20;

type Saved = { path: string; state: Data };

type SavedStacks = { tab: number; stacks: Array<Array<Saved>> };

function isData(value: unknown): value is Data {
  return typeof value === "object" && value != null && !Array.isArray(value);
}

function isSaved(value: unknown): value is Saved {
  return isData(value) && typeof value.path === "string" && isData(value.state);
}

export const saved = restorable<SavedStacks>(
  "sveltenative.routes",
  { tab: 0, stacks: [] },
  (value): value is SavedStacks =>
    isData(value) &&
    typeof value.tab === "number" &&
    Array.isArray(value.stacks) &&
    value.stacks.every(
      (stack: unknown) => Array.isArray(stack) && stack.every(isSaved),
    ),
);

export class Entry {
  readonly key: number;
  readonly url: URL;
  readonly route: RouteDefinition | null;
  readonly params: Params;
  readonly screen: Screen = $state({
    title: "",
    subtitle: "",
    backButtonHidden: false,
  });
  view: View = $state.raw(emptyView);
  form: unknown = $state.raw(null);
  state: Data = {};
  deps = new SvelteSet<string>();
  refreshes = 0;
  isGuarded = false;

  constructor(
    key: number,
    url: URL,
    route: RouteDefinition | null,
    params: Params,
  ) {
    this.key = key;
    this.url = url;
    this.route = route;
    this.params = params;
  }
}

function isSameLocation(left: URL, right: URL): boolean {
  return left.pathname === right.pathname && left.search === right.search;
}

const counters = { serial: 0, keys: 0 };
export const routing = { hosts: (): ReadonlyArray<string> => [] };
type Preloaded = { root: RootLoad | null; page: Entry | Redirect };

const preloads = new SvelteMap<string, Promise<Preloaded>>();

export class Router {
  stacks: Array<Array<Entry>> = $state.raw([[]]);
  tab = $state(0);
  modal: Entry | null = $state.raw(null);
  rootData: Data = $state.raw({});
  rootState: "unloaded" | "loaded" | "failed" = $state("unloaded");
  navigating: Navigation | null = $state.raw(null);
  rootDeps = new SvelteSet<string>();
  rootURL: URL | null = null;
  unrooted = new SvelteSet<number>();
  blocked = new SvelteSet<number>();
  held = new SvelteMap<number, Array<Saved>>();
  animation: AnimationOptions = true;
  tabs: ReadonlyArray<string> = [];

  #save(): void {
    saved.value = {
      tab: this.tab,
      stacks: this.stacks.map(
        (stack, tab) =>
          this.held.get(tab) ??
          stack
            .filter(
              (entry, index) =>
                index > 0 || entry.url.pathname !== (this.tabs[tab] ?? "/"),
            )
            .map((entry) => ({
              path: entry.url.pathname + entry.url.search,
              state: entry.state,
            })),
      ),
    };
  }

  #show(tab: number, stack: Array<Entry>): void {
    this.modal = null;
    this.tab = tab;
    this.stacks = this.stacks.with(tab, stack);
    this.#save();
  }

  async #leave(
    stack: Array<Entry>,
    isNative: boolean,
    tab = this.tab,
  ): Promise<void> {
    if (stack.at(-1) === this.top) return;
    const from = this.target(this.top);
    const to = this.target(stack.at(-1) ?? null);
    if (!isNative && !(await canNavigate(from, to, "popstate"))) return;
    const serial = ++counters.serial;
    this.navigating = null;
    const apply = (): void => {
      this.#show(tab, stack);
    };
    if (isNative || stack === this.stack) apply();
    else withAnimation(apply, this.animation);
    arrive(from, to, "popstate");
    await recheckRoot(this, serial);
  }

  #rooted(tab: number): void {
    this.unrooted.delete(tab);
    this.blocked.delete(tab);
    this.held.delete(tab);
  }

  #isRoot(entry: Entry | undefined, tab: number): boolean {
    return (
      entry != null &&
      entry.url.pathname === this.tabs[tab] &&
      entry.view.error == null
    );
  }

  get stack(): Array<Entry> {
    return this.stacks[this.tab] ?? [];
  }

  get top(): Entry | null {
    return this.modal ?? this.stack.at(-1) ?? null;
  }

  adopt(root: Extract<RootLoad, { kind: "loaded" }>): void {
    this.rootData = root.data;
    this.rootDeps = new SvelteSet(root.deps);
    this.rootURL = root.url;
    this.rootState = "loaded";
  }

  needsRoot(url: URL): boolean {
    return (
      this.rootState !== "loaded" ||
      (this.rootURL != null && !isSameLocation(this.rootURL, url))
    );
  }

  visits(): Array<Entry> {
    const entries = this.stacks.flat();
    return this.modal == null ? entries : [...entries, this.modal];
  }

  target(entry: Entry | null): NavigationTarget | null {
    if (entry == null) return null;
    return {
      url: entry.url,
      params: entry.params,
      route: { id: entry.route?.id ?? null },
    };
  }

  destination(url: URL): number {
    const exact = this.tabs.indexOf(url.pathname);
    if (exact !== -1) return exact;
    const within = this.tabs.findIndex(
      (path) => path !== "/" && url.pathname.startsWith(`${path}/`),
    );
    return within === -1 ? this.tab : within;
  }

  tabRoot(url: URL): Entry | null {
    const tab = this.tabs.indexOf(url.pathname);
    const entry = this.stacks[tab]?.[0];
    return entry != null && this.#isRoot(entry, tab) ? entry : null;
  }

  unroot(): void {
    for (const tab of this.tabs.keys()) {
      if (!this.#isRoot(this.stacks[tab]?.[0], tab)) this.unrooted.add(tab);
    }
  }

  plant(tab: number, root: Entry, restored: Array<Entry>): void {
    const kept = (this.stacks[tab] ?? []).filter((entry) => !entry.isGuarded);
    this.#rooted(tab);
    this.stacks = this.stacks.with(tab, [
      root,
      ...(kept.length > 0 ? kept : restored),
    ]);
    this.#save();
  }

  hold(tab: number, stack: Array<Saved>): void {
    if (stack.length === 0 || this.stacks[tab] == null) return;
    this.held.set(tab, stack);
    this.#save();
  }

  open(tab: number): void {
    if (this.stacks[tab]?.length === 0) {
      this.select(tab);
      return;
    }
    if (this.stacks[tab] == null) return;
    this.tab = tab;
    this.#save();
  }

  reveal(root: Entry): void {
    const tab = this.stacks.findIndex((stack) => stack[0] === root);
    if (tab !== -1)
      withAnimation(() => this.#show(tab, [root]), this.animation);
  }

  commit(entry: Entry, shouldReplace: boolean, tab: number): void {
    withAnimation(() => {
      const presentation = entry.route?.page.presentation;
      if (presentation === "sheet" || presentation === "fullScreen") {
        this.modal = entry;
        return;
      }
      if (this.#isRoot(entry, tab)) {
        this.#rooted(tab);
        this.#show(tab, [entry]);
        return;
      }
      const stack = this.stacks[tab] ?? [];
      const last = stack.at(-1);
      const isReplaces =
        last != null && (shouldReplace || isSameLocation(last.url, entry.url));
      this.#show(
        tab,
        isReplaces ? [...stack.slice(0, -1), entry] : [...stack, entry],
      );
    }, this.animation);
  }

  swap(old: Entry, next: Entry): void {
    if (this.modal === old) {
      this.modal = next;
      return;
    }
    for (const [tab, stack] of this.stacks.entries()) {
      const index = stack.indexOf(old);
      if (index === -1) continue;
      this.stacks = this.stacks.with(tab, stack.with(index, next));
      this.#save();
      return;
    }
  }

  select(tab: number): void {
    if (tab === this.tab || this.stacks[tab] == null) return;
    const from = this.target(this.top);
    const serial = ++counters.serial;
    this.navigating = null;
    this.#show(tab, this.stacks[tab]);
    if (this.top == null) {
      void navigate(appURL(this.tabs[tab] ?? "/"), "link");
      return;
    }
    arrive(from, this.target(this.top), "link");
    void recheckRoot(this, serial);
  }

  pop(depth: number, tab = this.tab): void {
    void this.#leave((this.stacks[tab] ?? []).slice(0, depth + 1), true, tab);
  }

  dismiss(): void {
    void this.#leave(this.stack, true);
  }

  back(): void {
    if (this.modal != null) {
      void this.#leave(this.stack, false);
    } else if (this.stack.length > 1) {
      void this.#leave(this.stack.slice(0, -1), false);
    }
  }

  popToRoot(): void {
    void this.#leave(this.stack.slice(0, 1), false);
  }
}

const appRouter = new Router();
const scope = { isPerRequest: false };
const [getRequestRouter, setRequestRouter, hasRequestRouter] =
  createContext<Router>();

export function provideRouter(request: Router): void {
  if (request === appRouter) return;
  scope.isPerRequest = true;
  setRequestRouter(request);
}

export function currentRouter(): Router {
  return scope.isPerRequest && hasRequestRouter()
    ? getRequestRouter()
    : appRouter;
}

export const updates = $state({ current: false });

function merge(base: Data, steps: Array<Data>): Data {
  const merged: Data = { ...base };
  for (const step of steps) Object.assign(merged, step);
  return merged;
}

const trackedKeys = new Set<PropertyKey>([
  "href",
  "pathname",
  "search",
  "searchParams",
  "toString",
  "toJSON",
]);

function trackable(url: URL, onRead: () => void): URL {
  return new Proxy(url, {
    get(target, key) {
      if (trackedKeys.has(key)) onRead();
      const value: unknown = Reflect.get(target, key);
      if (typeof value !== "function") return value;
      return (...args: Array<unknown>): unknown =>
        Reflect.apply(value, target, args);
    },
  });
}

async function loadSteps(
  steps: Array<{ load?: LayoutLoad }>,
  base: Data,
  url: URL,
  params: Params,
  routeId: string,
  deps: Set<string>,
  fetcher: typeof fetch = fetch,
  eventURL = url,
): Promise<{
  data: Array<Data>;
  failure: { step: number; cause: unknown } | null;
}> {
  const data: Array<Data> = [];
  for (const [step, { load }] of steps.entries()) {
    try {
      const result = await load?.({
        params,
        url: eventURL,
        route: { id: routeId },
        fetch: async (input, init) => {
          const target = input instanceof Request ? input.url : input;
          deps.add(new URL(target, url).href);
          return fetcher(input, init);
        },
        parent: async () => merge(base, data),
        depends: (...keys) => {
          for (const key of keys) deps.add(new URL(key, url).href);
        },
      });
      data.push(result ?? {});
    } catch (error) {
      return { data, failure: { step, cause: error } };
    }
  }
  return { data, failure: null };
}

function layouts(
  levels: Array<Level>,
  steps: Array<Data>,
  params: Params,
): Array<Layer> {
  const layers: Array<Layer> = [];
  for (const [index, level] of levels.entries()) {
    if (level.layout == null) continue;
    layers.push({
      kind: "layout",
      component: level.layout,
      data: steps[index] ?? {},
      params,
    });
  }
  return layers;
}

function successView(
  route: RouteDefinition,
  params: Params,
  steps: Array<Data>,
): View {
  return {
    status: 200,
    error: null,
    steps,
    chain: [
      ...layouts(route.levels, steps, params),
      {
        kind: "page",
        component: route.page.component,
        data: steps[route.levels.length] ?? {},
        params,
      },
    ],
  };
}

function failureView(
  route: RouteDefinition | null,
  step: number,
  status: number,
  error: AppError,
  steps: Array<Data>,
  params: Params,
): View {
  const levels = route?.levels ?? [];
  const boundary = levels.findLastIndex(
    (level, index) => index <= step && level.error != null,
  );
  const component = boundary === -1 ? root.error : levels[boundary]?.error;
  return {
    status,
    error,
    steps,
    chain: [
      ...layouts(levels.slice(0, Math.max(boundary, 0)), steps, params),
      { kind: "error", component, status, message: error.message },
    ],
  };
}

export function showError(status: number, message: string): void {
  const top = currentRouter().top;
  if (top == null) return;
  const step = top.route?.levels.length ?? -1;
  top.view = failureView(
    top.route,
    step,
    status,
    { message },
    top.view.steps,
    top.params,
  );
}

async function unexpected(
  error: unknown,
  event: NavigationEvent,
  status: number,
  message: string,
): Promise<AppError> {
  const { handleError } = appHooks;
  if (handleError == null) {
    if (status !== 404) console.warn(error);
    return { message };
  }
  try {
    return (
      (await handleError({ error, event, status, message })) ?? { message }
    );
  } catch (error_) {
    console.warn(error_);
    return { message };
  }
}

async function assemble(
  route: RouteDefinition | null,
  url: URL,
  params: Params,
  deps: Set<string>,
  rootData: Data,
  fetcher: typeof fetch = fetch,
): Promise<View | Redirect> {
  if (route == null) {
    const error = await unexpected(
      new Error(`Not found: ${url.pathname}`),
      { params, route: { id: null }, url },
      404,
      "Not Found",
    );
    return failureView(null, -1, 404, error, [], params);
  }
  const { data, failure } = await loadSteps(
    [...route.levels, route.page],
    rootData,
    url,
    params,
    route.id,
    deps,
    fetcher,
  );
  if (failure == null) return successView(route, params, data);
  if (isRedirect(failure.cause)) return failure.cause;
  if (isHttpError(failure.cause)) {
    return failureView(
      route,
      failure.step,
      failure.cause.status,
      failure.cause.body,
      data,
      params,
    );
  }
  const error = await unexpected(
    failure.cause,
    { params, route: { id: route.id }, url },
    500,
    "Internal Error",
  );
  return failureView(route, failure.step, 500, error, data, params);
}

function rootErrorView(status: number, error: AppError): View {
  return {
    status,
    error,
    steps: [],
    chain: [
      { kind: "error", component: undefined, status, message: error.message },
    ],
  };
}

export async function loadRoot(
  url: URL,
  fetcher: typeof fetch = fetch,
): Promise<RootLoad> {
  const deps = new SvelteSet<string>();
  const usage = { isURLRead: false };
  const { data, failure } = await loadSteps(
    [root],
    {},
    url,
    {},
    "/",
    deps,
    fetcher,
    trackable(url, () => (usage.isURLRead = true)),
  );
  if (failure == null) {
    return {
      kind: "loaded",
      data: data[0] ?? {},
      deps,
      url: usage.isURLRead ? url : null,
    };
  }
  if (isRedirect(failure.cause))
    return { kind: "redirect", redirect: failure.cause };
  if (isHttpError(failure.cause)) {
    return {
      kind: "failed",
      view: rootErrorView(failure.cause.status, failure.cause.body),
    };
  }
  const matched = matchRoute(url);
  const error = await unexpected(
    failure.cause,
    { params: {}, route: { id: matched?.route.id ?? null }, url },
    500,
    "Internal Error",
  );
  return { kind: "failed", view: rootErrorView(500, error) };
}

export function failedEntry(url: URL, view: View): Entry {
  const matched = matchRoute(url);
  const entry = new Entry(
    ++counters.keys,
    url,
    matched?.route ?? null,
    matched?.params ?? {},
  );
  entry.view = view;
  return entry;
}

async function rootFor(
  router: Router,
  url: URL,
  isForced: boolean,
): Promise<RootLoad | null> {
  return isForced || router.needsRoot(url) ? loadRoot(url) : null;
}

function rootBlock(url: URL, loaded: RootLoad | null): Entry | Redirect | null {
  if (loaded == null || loaded.kind === "loaded") return null;
  return loaded.kind === "redirect"
    ? loaded.redirect
    : failedEntry(url, loaded.view);
}

function block(router: Router): void {
  router.rootState = "unloaded";
  router.unroot();
}

async function settleRoot(
  router: Router,
  loaded: RootLoad,
  url: URL,
  shouldReplace: boolean,
): Promise<void> {
  if (loaded.kind === "loaded") {
    router.adopt(loaded);
    return;
  }
  block(router);
  if (loaded.kind === "redirect") {
    await navigate(
      redirectURL(loaded.redirect.location, url),
      "goto",
      { replaceState: shouldReplace },
      1,
      true,
    );
    return;
  }
  const failure = failedEntry(url, loaded.view);
  failure.isGuarded = true;
  const top = router.top;
  router.rootState = "failed";
  if (top == null) router.commit(failure, false, router.destination(url));
  else router.swap(top, failure);
}

async function recheckRoot(router: Router, serial: number): Promise<void> {
  const url = router.top?.url;
  if (url == null || !router.needsRoot(url)) return;
  const loaded = await loadRoot(url);
  if (serial === counters.serial) await settleRoot(router, loaded, url, false);
}

export async function reloadRoot(): Promise<RootLoad> {
  const router = currentRouter();
  let serial: number;
  let url: URL;
  let loaded: RootLoad;
  router.blocked.clear();
  do {
    serial = counters.serial;
    url = router.top?.url ?? appURL("/");
    loaded = await loadRoot(url);
  } while (serial !== counters.serial);
  await settleRoot(router, loaded, url, true);
  return loaded;
}

async function revive(
  router: Router,
  stack: Array<Saved>,
): Promise<Array<Entry>> {
  const entries: Array<Entry> = [];
  for (const { path, state } of stack) {
    const { root, page } = await load(router, appURL(path));
    if (page instanceof Redirect || (root != null && root.kind !== "loaded"))
      break;
    page.state = state;
    entries.push(page);
  }
  return entries;
}

export async function fillTabs(
  router: Router,
  serial = counters.serial,
): Promise<void> {
  const tabs = [...router.unrooted].filter((tab) => !router.blocked.has(tab));
  await Promise.all(
    tabs.map(async (tab) => {
      const { root, page } = await load(
        router,
        appURL(router.tabs[tab] ?? "/"),
      );
      const isCurrent = (): boolean =>
        serial === counters.serial && router.unrooted.has(tab);
      if (!isCurrent()) return;
      if (root != null && root.kind !== "loaded") {
        router.blocked.add(tab);
        return;
      }
      if (page instanceof Redirect) {
        router.unrooted.delete(tab);
        return;
      }
      const restored = await revive(router, router.held.get(tab) ?? []);
      if (isCurrent()) router.plant(tab, page, restored);
    }),
  );
}

export function matchRoute(
  url: URL,
): { route: RouteDefinition; params: Params } | null {
  return resolveRoute(routes, routePath(url), matchers);
}

export async function visit(
  url: URL,
  matched = matchRoute(url),
  rootData = currentRouter().rootData,
  fetcher: typeof fetch = fetch,
): Promise<Entry | Redirect> {
  const deps = new SvelteSet<string>();
  const view = await assemble(
    matched?.route ?? null,
    url,
    matched?.params ?? {},
    deps,
    rootData,
    fetcher,
  );
  if (view instanceof Redirect) return view;
  const entry = new Entry(
    ++counters.keys,
    url,
    matched?.route ?? null,
    matched?.params ?? {},
  );
  entry.deps = deps;
  entry.view = view;
  return entry;
}

async function arrival(
  router: Router,
  url: URL,
  isInvalidating: boolean,
): Promise<{ root: RootLoad | null; page: Entry | Redirect | null }> {
  const preloaded = isInvalidating ? undefined : preloads.get(url.href);
  preloads.clear();
  if (isInvalidating) router.blocked.clear();
  return (
    (await preloaded) ?? {
      root: await rootFor(router, url, isInvalidating),
      page: null,
    }
  );
}

export async function navigate(
  url: URL,
  type: NavigationType,
  options: NavigateOptions = {},
  redirects = 0,
  isGuarded = false,
): Promise<void> {
  const router = currentRouter();
  const matched = matchRoute(url);
  const to: NavigationTarget = {
    url,
    params: matched?.params ?? {},
    route: { id: matched?.route.id ?? null },
  };
  const from = router.target(router.top);
  if (!(await canNavigate(from, to, type))) return;
  const current = ++counters.serial;

  const { promise: complete, resolve: finish } = Promise.withResolvers<void>();
  router.navigating = { from, to, type, willUnload: false, complete };

  const isInvalidating = options.invalidateAll === true;
  const { root: loaded, page } = await arrival(router, url, isInvalidating);
  if (current !== counters.serial) {
    finish();
    return;
  }
  if (loaded?.kind === "loaded") router.adopt(loaded);
  else if (loaded != null) block(router);
  const failure = rootBlock(url, loaded);
  const isRootFailure = failure != null;
  const refreshes =
    isInvalidating && !isRootFailure
      ? router.visits().map(async (entry) => refresh(entry))
      : [];
  const tab = router.destination(url);
  const root = router.tabRoot(url);
  const settled = await capRedirects(
    failure ?? root ?? page ?? (await visit(url, matched)),
    url,
    redirects,
    isRootFailure,
  );
  if (current !== counters.serial) {
    finish();
  } else if (settled === root) {
    router.reveal(root);
    router.navigating = null;
    finish();
    arrive(from, to, type);
  } else if (settled instanceof Redirect) {
    router.navigating = null;
    finish();
    await navigate(
      redirectURL(settled.location, url),
      type,
      { ...options, invalidateAll: isInvalidating && isRootFailure },
      redirects + 1,
      isGuarded || isRootFailure,
    );
  } else {
    settled.state = options.state ?? {};
    settled.isGuarded = isGuarded || isRootFailure;
    if (isRootFailure) router.rootState = "failed";
    router.commit(settled, options.replaceState ?? false, tab);
    router.navigating = null;
    finish();
    arrive(from, to, type);
  }
  const isFilling = !isGuarded && !isRootFailure && current === counters.serial;
  await Promise.all([
    ...refreshes,
    isFilling ? fillTabs(router, current) : null,
  ]);
}

async function capRedirects(
  visited: Entry | Redirect,
  url: URL,
  redirects: number,
  isRoot: boolean,
): Promise<Entry | Redirect> {
  if (!(visited instanceof Redirect) || redirects < redirectLimit)
    return visited;
  const error = await unexpected(
    new Error(`Redirect loop while navigating to ${url.pathname}${url.search}`),
    { params: {}, route: { id: null }, url },
    500,
    "Internal Error",
  );
  return failedEntry(
    url,
    isRoot
      ? rootErrorView(500, error)
      : failureView(null, -1, 500, error, [], {}),
  );
}

async function open(url: URL): Promise<Entry | null> {
  let location = url;
  for (let redirects = 0; redirects <= redirectLimit; redirects += 1) {
    const visited = await visit(location);
    if (!(visited instanceof Redirect)) return visited;
    location = redirectURL(visited.location, location);
  }
  console.warn("Too many redirects");
  return null;
}

async function refresh(entry: Entry): Promise<void> {
  if (entry.route == null) return;
  const router = currentRouter();
  const serial = ++entry.refreshes;
  const deps = new SvelteSet<string>();
  const view = await assemble(
    entry.route,
    entry.url,
    entry.params,
    deps,
    router.rootData,
  );
  if (serial !== entry.refreshes || !router.visits().includes(entry)) return;
  if (view instanceof Redirect) {
    const location = redirectURL(view.location, entry.url);
    if (entry === router.top) {
      await navigate(location, "goto", { replaceState: true });
      return;
    }
    const next = await open(location);
    if (next != null && serial === entry.refreshes) router.swap(entry, next);
    return;
  }
  entry.deps = deps;
  entry.view = view;
}

export async function invalidate(
  resource: string | URL | ((url: URL) => boolean),
): Promise<void> {
  preloads.clear();
  const router = currentRouter();
  const href =
    typeof resource === "function"
      ? null
      : new SvelteURL(resource, router.top?.url ?? origin).href;
  const isMatch = (dep: string): boolean =>
    typeof resource === "function"
      ? resource(new SvelteURL(dep))
      : dep === href;
  const work: Array<Promise<unknown>> = [];
  for (const entry of router.visits()) {
    if ([...entry.deps].some((dep) => isMatch(dep))) work.push(refresh(entry));
  }
  if ([...router.rootDeps].some((dep) => isMatch(dep))) work.push(reloadRoot());
  await Promise.all(work);
}

export async function invalidateAll(): Promise<void> {
  preloads.clear();
  const loaded = await reloadRoot();
  if (loaded.kind !== "loaded") return;
  await Promise.all(
    currentRouter()
      .visits()
      .map(async (entry) => refresh(entry)),
  );
}

export function resolveHref(href: string | URL): URL | null {
  const url = new SvelteURL(href, currentRouter().top?.url ?? origin);
  const isWeb = url.protocol === "http:" || url.protocol === "https:";
  const isApp =
    url.origin === origin || (isWeb && routing.hosts().includes(url.host));
  return isApp ? appURL(url.pathname + url.search + url.hash) : null;
}

async function load(router: Router, url: URL): Promise<Preloaded> {
  const root = await rootFor(router, url, false);
  const page =
    rootBlock(url, root) ??
    (await visit(
      url,
      matchRoute(url),
      root?.kind === "loaded" ? root.data : router.rootData,
    ));
  return { root, page };
}

export async function preload(url: URL): Promise<Preloaded> {
  const pending = preloads.get(url.href) ?? load(currentRouter(), url);
  preloads.set(url.href, pending);
  return pending;
}

export function preloadedData(root: RootLoad | null, entry: Entry): Data {
  if (root == null) return merge(currentRouter().rootData, entry.view.steps);
  return merge(root.kind === "loaded" ? root.data : {}, entry.view.steps);
}
