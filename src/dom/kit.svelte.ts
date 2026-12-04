import { createContext } from "svelte";
import { SvelteMap } from "svelte/reactivity";
import { hooks as appHooks } from "virtual:sveltenative/routes";
import type { Entry, RootLoad, Router } from "../kit/client.svelte.ts";
import {
  appURL,
  failedEntry,
  loadRoot,
  matchRoute,
  navigate,
  provideRouter,
  redirectURL,
  routing,
  visit,
} from "../kit/client.svelte.ts";
import { Redirect } from "../kit/errors.ts";
import { pathOf } from "./context.svelte.ts";
import {
  isShowing,
  onTraverse,
  reconcile,
  register,
  replaceURL,
} from "./history.ts";

export type Prepared = {
  root: Exclude<RootLoad, { kind: "redirect" }>;
  target: Entry;
  parents: ReadonlyMap<string, Entry>;
};

export type RequestScope = {
  readonly router: Router;
  readonly prepared: Prepared;
};

const [getRequest, setRequest] = createContext<RequestScope>();

const client = { initialized: null as Promise<void> | null, isStarted: false };

function toRouter(url: URL | string): URL {
  const target = new URL(
    url,
    typeof location === "undefined" ? "http://localhost" : location.href,
  );
  return appURL(target.pathname + target.search + target.hash);
}

function toBrowser(url: URL | undefined): string | undefined {
  if (url == null) return undefined;
  return new URL(pathOf(url), location.origin).href;
}

function ancestors(url: URL): Array<string> {
  const segments = url.pathname.split("/").filter((segment) => segment !== "");
  return segments
    .map((_, index) => `/${segments.slice(0, index).join("/")}`)
    .filter((path) => path !== url.pathname);
}

export async function prepare(
  location: URL,
  fetcher: typeof fetch,
): Promise<Prepared | Redirect> {
  if (typeof window !== "undefined")
    await (client.initialized ??= Promise.resolve(appHooks.init?.()));
  const url = toRouter(location);
  const root = await loadRoot(url, fetcher);
  if (root.kind === "redirect") return away(root.redirect, url);
  if (root.kind === "failed")
    return {
      root,
      target: failedEntry(url, root.view),
      parents: new SvelteMap(),
    };
  const candidates = ancestors(url)
    .map((path) => appURL(path))
    .filter((candidate) => matchRoute(candidate) != null);
  const [target, ...visited] = await Promise.all([
    visit(url, matchRoute(url), root.data, fetcher),
    ...candidates.map(async (candidate) =>
      visit(candidate, matchRoute(candidate), root.data, fetcher),
    ),
  ]);
  if (target instanceof Redirect) return away(target, url);
  const parents = new SvelteMap<string, Entry>();
  for (const parent of visited) {
    if (!(parent instanceof Redirect)) parents.set(parent.url.pathname, parent);
  }
  return { root, target, parents };
}

function away(redirect: Redirect, url: URL): Redirect {
  return new Redirect(
    redirect.status,
    pathOf(redirectURL(redirect.location, url)),
  );
}

export function provideRequest(request: RequestScope): void {
  provideRouter(request.router);
  setRequest(request);
}

function assemble(
  router: Router,
  { root, target, parents }: Prepared,
  roots: ReadonlyArray<string>,
): void {
  router.navigating = null;
  router.modal = null;
  if (root.kind === "loaded") router.adopt(root);
  else router.rootState = "failed";
  router.stacks = roots.length > 0 ? roots.map(() => []) : [[]];
  const tab = router.destination(target.url);
  const rootPath = roots[tab];
  const base = rootPath == null ? undefined : parents.get(rootPath);
  const isModal =
    target.route?.page.presentation === "sheet" ||
    target.route?.page.presentation === "fullScreen";
  const isRoot = base == null || rootPath === target.url.pathname;
  router.tab = tab;
  if (isRoot) router.stacks = router.stacks.with(tab, [target]);
  else if (isModal) {
    router.stacks = router.stacks.with(tab, [base]);
    router.modal = target;
  } else router.stacks = router.stacks.with(tab, [base, target]);
}

async function fillTabs(
  router: Router,
  roots: ReadonlyArray<string>,
): Promise<void> {
  await Promise.all(
    roots.map(async (path, tab) => {
      const isFilled = (): boolean =>
        router.stacks[tab]?.[0]?.url.pathname === path;
      if (isFilled()) return;
      const entry = await visit(appURL(path));
      if (entry instanceof Redirect || isFilled()) return;
      router.stacks = router.stacks.with(tab, [
        entry,
        ...(router.stacks[tab] ?? []),
      ]);
    }),
  );
}

function follow(router: Router, roots: ReadonlyArray<string>): void {
  for (const tab of router.stacks.keys()) {
    register(`route:${String(tab)}`, {
      depth: () => Math.max((router.stacks[tab]?.length ?? 1) - 1, 0),
      pop: (depth) => {
        if (router.tab !== tab) router.select(tab);
        router.pop(depth, tab);
      },
      forward: async (_depth, url) => navigate(toRouter(url), "popstate"),
      urlAt: (depth) =>
        tab === router.tab
          ? toBrowser(router.stacks[tab]?.[depth]?.url)
          : undefined,
    });
  }
  register("route:modal", {
    depth: () => (router.modal == null ? 0 : 1),
    pop: () => router.dismiss(),
    forward: async (_depth, url) => navigate(toRouter(url), "popstate"),
    urlAt: (depth) => (depth === 1 ? toBrowser(router.modal?.url) : undefined),
  });
  onTraverse((url, isKnown) => {
    const tab = router.stacks.findIndex((stack) =>
      isShowing(toBrowser(stack.at(-1)?.url), url.href),
    );
    if (tab !== -1) {
      if (tab !== router.tab) router.select(tab);
      return;
    }
    if (!isKnown)
      void navigate(toRouter(url), "popstate", { replaceState: true });
  });
  $effect(() => {
    for (const [tab, stack] of router.stacks.entries()) {
      if (stack.length > 0) reconcile(`route:${String(tab)}`);
    }
    reconcile("route:modal");
    const top = toBrowser(router.top?.url);
    if (top != null) replaceURL(top);
  });
  void fillTabs(router, roots);
}

function isPlainClick(event: MouseEvent): boolean {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

function onclick(event: MouseEvent): void {
  if (
    !client.isStarted ||
    !isPlainClick(event) ||
    !(event.target instanceof Element)
  )
    return;
  const anchor = event.target.closest("a[href]");
  if (!(anchor instanceof HTMLAnchorElement)) return;
  if (anchor.target !== "" && anchor.target !== "_self") return;
  if (anchor.hasAttribute("download") || anchor.relList.contains("external"))
    return;
  const reload = anchor.closest<HTMLElement>("[data-sveltekit-reload]");
  if (reload != null && reload.dataset.sveltekitReload !== "off") return;
  const url = new URL(anchor.href);
  if (url.origin !== location.origin) return;
  const isHashOnly =
    url.hash !== "" &&
    url.pathname === location.pathname &&
    url.search === location.search;
  if (isHashOnly) return;
  const target = toRouter(url);
  event.preventDefault();
  if (matchRoute(target) == null) {
    location.assign(url);
    return;
  }
  const marker = anchor.closest<HTMLElement>("[data-sveltekit-replacestate]");
  const isReplaceState =
    marker != null && marker.dataset.sveltekitReplacestate !== "off";
  void navigate(target, "link", { replaceState: isReplaceState });
}

if (typeof window !== "undefined")
  document.documentElement.addEventListener("click", onclick);

export function start(
  router: Router,
  hosts: () => ReadonlyArray<string> = () => [],
  _shouldRestore = true,
  tabs: ReadonlyArray<string> = [],
): void {
  const { prepared } = getRequest();
  const hasHome = matchRoute(appURL("/")) != null;
  const roots = !hasHome || tabs.length > 0 ? tabs : ["/"];
  router.tabs = tabs;
  routing.hosts = () =>
    typeof location === "undefined" ? hosts() : [...hosts(), location.host];
  assemble(router, prepared, roots);
  if (typeof window === "undefined" || client.isStarted) return;
  client.isStarted = true;
  follow(router, roots);
}
