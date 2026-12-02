import { SvelteSet, SvelteURL } from "svelte/reactivity";
import { hooks as appHooks } from "virtual:sveltenative/routes";
import type { Entry } from "../kit/client.svelte.ts";
import type { Data } from "../kit/types.ts";
import {
  loadRoot,
  matchRoute,
  navigate,
  origin,
  router,
  routing,
  visit,
} from "../kit/client.svelte.ts";
import { Redirect } from "../kit/errors.ts";
import { onTraverse, reconcile, register, replaceURL } from "./history.ts";

export type Prepared = {
  url: URL;
  rootData: Data;
  rootDeps: Set<string>;
  entries: ReadonlyMap<string, Entry>;
};

const client = {
  initialized: null as Promise<void> | null,
  prepared: null as Prepared | null,
  isStarted: false,
};

function toRouter(url: URL | string): URL {
  const target = new URL(
    url,
    typeof location === "undefined" ? origin : location.href,
  );
  return new SvelteURL(target.pathname + target.search + target.hash, origin);
}

function toBrowser(url: URL | undefined): string | undefined {
  if (url == null) return undefined;
  return new URL(url.pathname + url.search + url.hash, location.href).href;
}

function ancestors(url: URL): Array<string> {
  const segments = url.pathname.split("/").filter((segment) => segment !== "");
  const paths = ["/"];
  for (let index = 1; index < segments.length; index += 1)
    paths.push(`/${segments.slice(0, index).join("/")}`);
  return paths.filter((path) => path !== url.pathname);
}

export async function prepare(
  location: URL,
  fetcher: typeof fetch,
): Promise<Prepared | Redirect> {
  if (typeof window !== "undefined")
    await (client.initialized ??= Promise.resolve(appHooks.init?.()));
  const url = toRouter(location);
  const root = await loadRoot(url, fetcher);
  const rootData = root?.data ?? {};
  const candidates = ancestors(url)
    .map((path) => new SvelteURL(path, origin))
    .filter((candidate) => matchRoute(candidate) != null);
  const [target, ...parents] = await Promise.all(
    [url, ...candidates].map(async (candidate) =>
      visit(candidate, matchRoute(candidate), rootData, fetcher),
    ),
  );
  if (target instanceof Redirect) return target;
  const entries = new Map<string, Entry>();
  for (const parent of parents) {
    if (!(parent instanceof Redirect)) entries.set(parent.url.pathname, parent);
  }
  if (target != null) entries.set(url.pathname, target);
  return { url, rootData, rootDeps: root?.deps ?? new Set(), entries };
}

export function adopt(prepared: Prepared): void {
  client.prepared = prepared;
}

function assemble(prepared: Prepared, roots: ReadonlyArray<string>): void {
  const target = prepared.entries.get(prepared.url.pathname);
  router.navigating = null;
  router.modal = null;
  router.rootData = prepared.rootData;
  router.tab = 0;
  router.stacks = roots.length > 0 ? roots.map(() => []) : [[]];
  if (target == null) return;
  const tab = router.destination(target.url);
  const rootPath = roots[tab];
  const base = rootPath == null ? undefined : prepared.entries.get(rootPath);
  const isModal =
    target.route?.page.presentation === "sheet" ||
    target.route?.page.presentation === "fullScreen";
  const isRoot = rootPath === target.url.pathname;
  const stack = [isRoot || base == null ? target : base];
  if (isModal && !isRoot && base != null) router.modal = target;
  else if (!isRoot && base != null) stack.push(target);
  router.tab = tab;
  router.stacks = router.stacks.with(tab, stack);
}

async function fillTabs(roots: ReadonlyArray<string>): Promise<void> {
  await Promise.all(
    roots.map(async (path, tab) => {
      const stack = router.stacks[tab] ?? [];
      if (stack[0]?.url.pathname === path) return;
      const entry = await visit(new SvelteURL(path, origin));
      if (entry instanceof Redirect) return;
      router.stacks = router.stacks.with(tab, [
        entry,
        ...(router.stacks[tab] ?? []),
      ]);
    }),
  );
}

function follow(roots: ReadonlyArray<string>): void {
  for (const tab of router.stacks.keys()) {
    register(`route:${String(tab)}`, {
      depth: () => Math.max((router.stacks[tab]?.length ?? 1) - 1, 0),
      pop: (depth) => {
        if (router.tab !== tab) router.select(tab);
        router.pop(depth, tab);
      },
      forward: (_depth, url) => void navigate(toRouter(url), "popstate"),
      urlAt: (depth) => toBrowser(router.stacks[tab]?.[depth]?.url),
    });
  }
  register("route:modal", {
    depth: () => (router.modal == null ? 0 : 1),
    pop: () => router.dismiss(),
    forward: (_depth, url) => void navigate(toRouter(url), "popstate"),
    urlAt: (depth) => (depth === 1 ? toBrowser(router.modal?.url) : undefined),
  });
  onTraverse((url, isKnown) => {
    const href = url.href;
    const tab = router.stacks.findIndex(
      (stack) => toBrowser(stack.at(-1)?.url) === href,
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
  void fillTabs(roots);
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
  if (
    anchor.hasAttribute("download") ||
    anchor.closest("[data-sveltekit-reload]") != null
  )
    return;
  const url = new URL(anchor.href);
  if (url.origin !== location.origin) return;
  const isHashOnly =
    url.hash !== "" &&
    url.pathname === location.pathname &&
    url.search === location.search;
  if (isHashOnly) return;
  event.preventDefault();
  const marker = anchor.closest<HTMLElement>("[data-sveltekit-replacestate]");
  const isReplaceState =
    marker != null && marker.dataset.sveltekitReplacestate !== "off";
  void navigate(toRouter(url), "link", { replaceState: isReplaceState });
}

if (typeof window !== "undefined")
  document.documentElement.addEventListener("click", onclick);

export function start(
  hosts: () => ReadonlyArray<string> = () => [],
  _shouldRestore = true,
  tabs: ReadonlyArray<string> = [],
): void {
  const prepared = client.prepared;
  const hasHome = matchRoute(new SvelteURL("/", origin)) != null;
  const roots = !hasHome || tabs.length > 0 ? tabs : ["/"];
  router.tabs = tabs;
  routing.hosts = () =>
    typeof location === "undefined" ? hosts() : [...hosts(), location.host];
  if (prepared != null) assemble(prepared, roots);
  router.rootDeps = new SvelteSet(prepared?.rootDeps);
  if (typeof window === "undefined" || client.isStarted) return;
  client.isStarted = true;
  follow(roots);
}
