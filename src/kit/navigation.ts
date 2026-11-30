import { onDestroy } from "svelte";
import type {
  AfterNavigate,
  BeforeNavigate,
  NavigateOptions,
  OnNavigate,
} from "./types.ts";
import {
  hooks,
  invalidateAll as invalidateEverything,
  invalidate as invalidateKey,
  navigate,
  preload,
  preloadedData,
  resolveHref,
  router,
} from "./client.svelte.ts";
import { Redirect } from "./errors.ts";

function routed(href: string | URL): URL {
  const url = resolveHref(href);
  if (url == null) {
    throw new Error(
      `${String(href)} isn't a route in this app. Use links.open from swiftui-svelte/native to open it.`,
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
  const preloaded = await preload(routed(href));
  if (preloaded instanceof Redirect) {
    return { type: "redirect", location: preloaded.location };
  }
  return {
    type: "loaded",
    status: preloaded.view.status,
    data: preloadedData(preloaded),
  };
}

export async function preloadCode(pathname: string): Promise<void> {
  routed(pathname);
}

export function back(): void {
  router.back();
}

export function popToRoot(): void {
  router.popToRoot();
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

export async function invalidate(depends: string | URL): Promise<void> {
  return invalidateKey(String(depends));
}

export async function invalidateAll(): Promise<void> {
  return invalidateEverything();
}

export async function refreshAll({
  includeLoadFunctions = true,
}: { includeLoadFunctions?: boolean } = {}): Promise<void> {
  if (includeLoadFunctions) await invalidateEverything();
}
