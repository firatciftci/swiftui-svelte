import { flushSync } from "svelte";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { back, goto, preloadData } from "@sveltenative/swiftui/kit/navigation";
import type { MirrorNode } from "./bridge.ts";
import { dispatch, findAll, mountComponent, reset } from "./bridge.ts";
import RouterLinks from "./components/RouterLinks.svelte";

const opened: Array<unknown> = [];

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  flushSync();
}

function titles(): Array<unknown> {
  return findAll("sn-screen").map((screen) => screen.attributes.get("title"));
}

function link(label: string): MirrorNode {
  const found = findAll("a").find((node) =>
    node.children.some((child) => child.text === label),
  );
  if (found == null) throw new Error(`no link ${label}`);
  return found;
}

beforeAll(async () => {
  vi.stubGlobal(
    "__nativeCall",
    (_id: number, module: string, method: string, json: string) => {
      if (module === "links" && method === "open")
        opened.push(...(JSON.parse(json) as Array<unknown>));
    },
  );
  vi.stubGlobal("__nativeModules", () => JSON.stringify({}));
  reset();
  mountComponent(RouterLinks);
  await tick();
  await tick();
});

afterEach(async () => {
  while (titles().length > 1) {
    back();
    await tick();
  }
});

it("pushes app routes, including web links to the router's hosts", async () => {
  dispatch(link("Item two"), "click");
  await tick();
  expect(titles()).toEqual(["Home", "Item 2"]);
  back();
  await tick();
  dispatch(link("Item three"), "click");
  await tick();
  expect(titles()).toEqual(["Home", "Item 3"]);
});

it("opens other web links through the system", async () => {
  dispatch(link("Svelte docs"), "click");
  await tick();
  expect(titles()).toEqual(["Home"]);
  expect(opened).toEqual(["https://svelte.dev/docs"]);
});

it("refuses to goto a URL the router doesn't handle", async () => {
  await expect(goto("https://svelte.dev/docs")).rejects.toThrow(/links\.open/);
});

it("replaces the top screen for a link with data-sveltekit-replacestate", async () => {
  dispatch(link("Item two"), "click");
  await tick();
  dispatch(link("Item one"), "click");
  await tick();
  expect(titles()).toEqual(["Home", "Item 1"]);
});

it("resolves a relative href inside text against the current screen", async () => {
  dispatch(link("the third item"), "click");
  await tick();
  expect(titles()).toEqual(["Home", "Item 3"]);
});

it("returns what preloadData loaded", async () => {
  await expect(preloadData("/items/2")).resolves.toMatchObject({
    type: "loaded",
    status: 200,
    data: { id: 2 },
  });
  await expect(preloadData("/redirect")).resolves.toEqual({
    type: "redirect",
    location: "/",
  });
});

it("opens a universal link on one of the router's hosts, and ignores other hosts", async () => {
  globalThis.__svelteAppEvent("openurl", "https://example.com/items/3");
  await tick();
  await tick();
  expect(titles()).toEqual(["Home", "Item 3"]);
  globalThis.__svelteAppEvent("openurl", "https://elsewhere.example/items/1");
  await tick();
  await tick();
  expect(titles()).toEqual(["Home", "Item 3"]);
});
