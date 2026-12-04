import { onDestroy } from "svelte";
import type {
  AfterNavigate,
  BeforeNavigate,
  NavigateOptions,
  OnNavigate,
} from "./types.ts";
import {
  currentRouter,
  hooks,
  invalidateAll,
  navigate,
  preload,
  preloadedData,
  resolveHref,
} from "./client.svelte.ts";
import { Redirect } from "./errors.ts";

export { invalidate, invalidateAll } from "./client.svelte.ts";

function routed(href: string | URL): URL {
  const url = resolveHref(href);
  if (url == null) {
    throw new Error(
      `${String(href)} isn't a route in this app. Use links.open from @sveltenative/core/native to open it.`,
    );
  }
  return url;
}

export async function goto(
  href: string | URL,
  options: NavigateOptions = {},
): Promise<void> {
  return navigate(routed(href), "goto", options);
}

export async function preloadData(
  href: string | URL,
): Promise<
  | { type: "loaded"; status: number; data: Record<string, unknown> }
  | { type: "redirect"; location: string }
> {
  const { root, page } = await preload(routed(href));
  if (page instanceof Redirect) {
    return { type: "redirect", location: page.location };
  }
  return {
    type: "loaded",
    status: page.view.status,
    data: preloadedData(root, page),
  };
}

export async function preloadCode(pathname: string): Promise<void> {
  routed(pathname);
}

export function back(): void {
  currentRouter().back();
}

export function popToRoot(): void {
  currentRouter().popToRoot();
}

function register<T>(set: Set<T>, callback: T): void {
  set.add(callback);
  onDestroy(() => set.delete(callback));
}

export function beforeNavigate(
  callback: (navigation: BeforeNavigate) => void,
): void {
  register(hooks.before, callback);
}

export function afterNavigate(
  callback: (navigation: AfterNavigate) => void,
): void {
  register(hooks.after, callback);
}

export function onNavigate(
  callback: (navigation: OnNavigate) => void | Promise<void>,
): void {
  register(hooks.onNavigate, callback);
}

export async function refreshAll({
  includeLoadFunctions = true,
}: { includeLoadFunctions?: boolean } = {}): Promise<void> {
  if (includeLoadFunctions) await invalidateAll();
}
