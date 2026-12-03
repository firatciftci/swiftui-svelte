import { SvelteSet, SvelteURL } from "svelte/reactivity";
import { hooks as appHooks } from "virtual:sveltenative/routes";
import type { Entry } from "../kit/client.svelte.ts";
import type { Data } from "../kit/types.ts";
import {
  loadRoot,
  matchRoute,
  origin,
  router,
  routing,
  visit,
} from "../kit/client.svelte.ts";
import { Redirect } from "../kit/errors.ts";

export type Prepared = { rootData: Data; rootDeps: Set<string>; entry: Entry };

const client = {
  initialized: null as Promise<void> | null,
  prepared: null as Prepared | null,
};

export async function prepare(
  location: URL,
  fetcher: typeof fetch,
): Promise<Prepared | Redirect> {
  if (typeof window !== "undefined")
    await (client.initialized ??= Promise.resolve(appHooks.init?.()));
  const url = new SvelteURL(
    location.pathname + location.search + location.hash,
    origin,
  );
  const root = await loadRoot(url, fetcher);
  const rootData = root?.data ?? {};
  const entry = await visit(url, matchRoute(url), rootData, fetcher);
  if (entry instanceof Redirect) return entry;
  return { rootData, rootDeps: root?.deps ?? new SvelteSet<string>(), entry };
}

export function adopt(prepared: Prepared): void {
  client.prepared = prepared;
}

export function start(
  hosts: () => ReadonlyArray<string> = () => [],
  _shouldRestore = true,
  tabs: ReadonlyArray<string> = [],
): void {
  const prepared = client.prepared;
  router.tabs = tabs;
  routing.hosts = () =>
    typeof location === "undefined" ? hosts() : [...hosts(), location.host];
  router.navigating = null;
  router.modal = null;
  router.tab = 0;
  router.stacks = tabs.length > 0 ? tabs.map(() => []) : [[]];
  if (prepared == null) return;
  router.rootData = prepared.rootData;
  router.rootDeps = new SvelteSet(prepared.rootDeps);
  router.tab = router.destination(prepared.entry.url);
  router.stacks = router.stacks.with(router.tab, [prepared.entry]);
}
