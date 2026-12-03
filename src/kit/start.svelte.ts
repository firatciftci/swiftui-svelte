import { SvelteURL } from "svelte/reactivity";
import { hooks as appHooks } from "virtual:sveltenative/routes";
import { onOpenURL, routePath } from "../app.ts";
import { launched } from "../launch.ts";
import { routeLinks } from "../renderer.ts";
import {
  matchRoute,
  navigate,
  origin,
  reloadRoot,
  resolveHref,
  router,
  routing,
  saved,
} from "./client.svelte.ts";

const lifecycle = { started: false };
const ready = Promise.withResolvers<void>();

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
      const hasHome = matchRoute(new SvelteURL("/", origin)) != null;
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
