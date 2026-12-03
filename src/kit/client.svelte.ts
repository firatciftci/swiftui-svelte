import type { Component } from "svelte";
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
import { onOpenURL, restorable, routePath } from "../app.ts";
import { launched } from "../launch.ts";
import { routeLinks, withAnimation } from "../renderer.ts";
import { isHttpError, isRedirect, Redirect } from "./errors.ts";
import { resolveRoute } from "./match.ts";

const origin = "http://localhost";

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

type View = {
  status: number;
  error: AppError | null;
  steps: Array<Data>;
  chain: Array<Layer>;
};

const emptyView: View = { status: 200, error: null, steps: [], chain: [] };

type Saved = { path: string; state: Data };

type SavedStacks = { tab: number; stacks: Array<Array<Saved>> };

function isData(value: unknown): value is Data {
  return typeof value === "object" && value != null && !Array.isArray(value);
}

function isSaved(value: unknown): value is Saved {
  return isData(value) && typeof value.path === "string" && isData(value.state);
}

const saved = restorable<SavedStacks>(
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
const routing = { hosts: (): ReadonlyArray<string> => [] };
const preloads = new SvelteMap<string, Promise<Entry | Redirect>>();

class Router {
  stacks: Array<Array<Entry>> = $state.raw([[]]);
  tab = $state(0);
  modal: Entry | null = $state.raw(null);
  rootData: Data = $state.raw({});
  navigating: Navigation | null = $state.raw(null);
  rootDeps = new SvelteSet<string>();
  animation: AnimationOptions = true;
  tabs: ReadonlyArray<string> = [];

  #save(): void {
    saved.value = {
      tab: this.tab,
      stacks: this.stacks.map((stack, tab) =>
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
    counters.serial += 1;
    this.navigating = null;
    const apply = (): void => {
      this.#show(tab, stack);
    };
    if (isNative || stack === this.stack) apply();
    else withAnimation(apply, this.animation);
    arrive(from, to, "popstate");
  }

  get stack(): Array<Entry> {
    return this.stacks[this.tab] ?? [];
  }

  get top(): Entry | null {
    return this.modal ?? this.stack.at(-1) ?? null;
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
    return tab === -1 ? null : (this.stacks[tab]?.[0] ?? null);
  }

  open(tab: number): void {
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
    counters.serial += 1;
    this.navigating = null;
    this.#show(tab, this.stacks[tab]);
    arrive(from, this.target(this.top), "link");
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

export const router = new Router();

export const updates = $state({ current: false });

const lifecycle = { started: false };
const ready = Promise.withResolvers<void>();

function merge(base: Data, steps: Array<Data>): Data {
  const merged: Data = { ...base };
  for (const step of steps) Object.assign(merged, step);
  return merged;
}

async function loadSteps(
  steps: Array<{ load?: LayoutLoad }>,
  base: Data,
  url: URL,
  params: Params,
  routeId: string,
  deps: Set<string>,
): Promise<{
  data: Array<Data>;
  failure: { step: number; cause: unknown } | null;
}> {
  const data: Array<Data> = [];
  for (const [step, { load }] of steps.entries()) {
    try {
      const result = await load?.({
        params,
        url,
        route: { id: routeId },
        fetch: async (input, init) => {
          const target = input instanceof Request ? input.url : input;
          deps.add(new URL(target, url).href);
          return fetch(input, init);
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
  const top = router.top;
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

async function reloadRoot(): Promise<void> {
  const deps = new SvelteSet<string>();
  const { data, failure } = await loadSteps(
    [root],
    {},
    router.top?.url ?? new SvelteURL(origin),
    {},
    "/",
    deps,
  );
  if (failure != null) {
    console.warn(failure.cause);
    return;
  }
  router.rootData = data[0] ?? {};
  router.rootDeps = deps;
}

async function visit(
  url: URL,
  matched = resolveRoute(routes, routePath(url), matchers),
): Promise<Entry | Redirect> {
  const deps = new SvelteSet<string>();
  const view = await assemble(
    matched?.route ?? null,
    url,
    matched?.params ?? {},
    deps,
    router.rootData,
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

export async function navigate(
  url: URL,
  type: NavigationType,
  options: NavigateOptions = {},
  redirects = 0,
): Promise<void> {
  const matched = resolveRoute(routes, routePath(url), matchers);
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

  const refreshes: Array<Promise<void>> = [];
  if (options.invalidateAll === true) {
    preloads.clear();
    await reloadRoot();
    for (const entry of router.visits()) refreshes.push(refresh(entry));
  }
  const tab = router.destination(url);
  const root = router.tabRoot(url);
  const preloaded = preloads.get(url.href);
  preloads.clear();
  const visited = root ?? (await (preloaded ?? visit(url, matched)));
  if (current !== counters.serial) {
    finish();
  } else if (visited === root) {
    router.reveal(root);
    router.navigating = null;
    finish();
    arrive(from, to, type);
  } else if (visited instanceof Redirect) {
    router.navigating = null;
    finish();
    if (redirects < 10) {
      await navigate(
        new SvelteURL(visited.location, url),
        type,
        { replaceState: true },
        redirects + 1,
      );
    } else {
      console.warn("Too many redirects");
    }
  } else {
    visited.state = options.state ?? {};
    router.commit(visited, options.replaceState ?? false, tab);
    router.navigating = null;
    finish();
    arrive(from, to, type);
  }
  await Promise.all(refreshes);
}

async function open(url: URL): Promise<Entry | null> {
  let location = url;
  for (let redirects = 0; redirects <= 10; redirects += 1) {
    const visited = await visit(location);
    if (!(visited instanceof Redirect)) return visited;
    location = new SvelteURL(visited.location, location);
  }
  console.warn("Too many redirects");
  return null;
}

async function refresh(entry: Entry): Promise<void> {
  if (entry.route == null) return;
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
    const location = new SvelteURL(view.location, entry.url);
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
  const href =
    typeof resource === "function"
      ? null
      : new SvelteURL(resource, router.top?.url ?? origin).href;
  const isMatch = (dep: string): boolean =>
    typeof resource === "function"
      ? resource(new SvelteURL(dep))
      : dep === href;
  const work: Array<Promise<void>> = [];
  for (const entry of router.visits()) {
    if ([...entry.deps].some((dep) => isMatch(dep))) work.push(refresh(entry));
  }
  if ([...router.rootDeps].some((dep) => isMatch(dep))) work.push(reloadRoot());
  await Promise.all(work);
}

export async function invalidateAll(): Promise<void> {
  preloads.clear();
  await Promise.all([
    reloadRoot(),
    ...router.visits().map(async (entry) => refresh(entry)),
  ]);
}

export function resolveHref(href: string | URL): URL | null {
  const url = new SvelteURL(href, router.top?.url ?? origin);
  if (url.origin === origin) return url;
  const isWeb = url.protocol === "http:" || url.protocol === "https:";
  if (!isWeb || !routing.hosts().includes(url.host)) return null;
  return new SvelteURL(url.pathname + url.search + url.hash, origin);
}

export async function preload(url: URL): Promise<Entry | Redirect> {
  const pending = preloads.get(url.href) ?? visit(url);
  preloads.set(url.href, pending);
  return pending;
}

export function preloadedData(entry: Entry): Data {
  return merge(router.rootData, entry.view.steps);
}

async function followRoute(target: URL, isReplacing: boolean): Promise<void> {
  await ready.promise;
  await navigate(target, "link", { replaceState: isReplacing });
}

export function start(
  hosts: () => ReadonlyArray<string> = () => [],
  shouldRestore = true,
  tabs: ReadonlyArray<string> = [],
): void {
  if (lifecycle.started) return;
  lifecycle.started = true;
  routing.hosts = hosts;
  router.tabs = tabs;
  router.stacks = tabs.length > 0 ? tabs.map(() => []) : [[]];
  const restored = shouldRestore
    ? $state.snapshot(saved.value)
    : { tab: 0, stacks: [] };
  const canRoute = (url: URL): boolean => {
    const isWeb = url.protocol === "http:" || url.protocol === "https:";
    return !isWeb || hosts().includes(url.host);
  };
  void Promise.resolve(appHooks.init?.())
    .then(async () => reloadRoot())
    .then(async () => {
      const hasHome = resolveRoute(routes, "/", matchers) != null;
      const roots = !hasHome || tabs.length > 0 ? tabs : ["/"];
      for (const path of roots) {
        await navigate(new SvelteURL(path, origin), "enter");
      }
      const links = await launched;
      if (links.some((link) => canRoute(link))) {
        router.open(0);
        return;
      }
      for (const [tab, stack] of restored.stacks.entries()) {
        if (router.stacks[tab] == null) continue;
        router.open(tab);
        for (const { path, state } of stack) {
          await navigate(new SvelteURL(path, origin), "enter", { state });
        }
      }
      router.open(restored.tab);
    })
    .then(() => ready.resolve());
  routeLinks({
    resolve: resolveHref,
    follow: (target, isReplacing) => void followRoute(target, isReplacing),
  });
  onOpenURL((url) => {
    if (!canRoute(url)) return;
    void ready.promise.then(async () =>
      navigate(new SvelteURL(routePath(url) + url.search, origin), "goto"),
    );
  });
}
