import { flushSync } from "svelte";
import { beforeAll, expect, it } from "vitest";
import { back, goto } from "@sveltenative/swiftui/kit/navigation";
import { page } from "@sveltenative/swiftui/kit/state";
import type { MirrorNode } from "./bridge.ts";
import { dispatch, find, findAll, mountComponent, reset } from "./bridge.ts";
import RouterTabs from "./components/RouterTabs.svelte";

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  flushSync();
}

function tabs(): Array<MirrorNode> {
  return findAll("sn-tab");
}

function stack(tab: number): Array<unknown> {
  const node = tabs()[tab];
  if (node == null) return [];
  return findAll("sn-screen", node).map((screen) =>
    screen.attributes.get("title"),
  );
}

function saved(): unknown {
  return JSON.parse(
    localStorage.getItem("sveltenative.restorable.sveltenative.routes") ??
      "null",
  );
}

beforeAll(async () => {
  reset();
  mountComponent(RouterTabs);
  for (let attempt = 0; attempt < 20 && stack(2).length === 0; attempt += 1) {
    await tick();
  }
});

it("renders a tab for each tab route, each with its own stack", () => {
  expect(
    tabs().map((tab) => [
      tab.attributes.get("title"),
      tab.attributes.get("symbol"),
      tab.attributes.get("badge"),
      tab.attributes.get("role"),
    ]),
  ).toEqual([
    ["Home", "house", undefined, undefined],
    ["Files", "folder", 2, undefined],
    ["Third", undefined, undefined, "search"],
  ]);
  for (const tab of tabs()) expect(find("sn-stack", tab)).toBeDefined();
  expect([stack(0), stack(1), stack(2)]).toEqual([["Home"], [""], ["Item 3"]]);
  expect(find("sn-tabs")?.attributes.get("selection")).toBe(0);
  expect(page.url.pathname).toBe("/");
});

it("pushes onto the selected tab and keeps each tab's stack when switching", async () => {
  await goto("/items/1");
  await tick();
  expect(stack(0)).toEqual(["Home", "Item 1"]);
  dispatch(find("sn-tabs"), "selectionchange", 1);
  await tick();
  expect(page.url.pathname).toBe("/files");
  await goto("/items/2");
  await tick();
  expect(stack(1)).toEqual(["", "Item 2"]);
  expect(stack(0)).toEqual(["Home", "Item 1"]);
  dispatch(find("sn-tabs"), "selectionchange", 0);
  await tick();
  expect(page.url.pathname).toBe("/items/1");
  expect(saved()).toEqual({
    tab: 0,
    stacks: [
      [{ path: "/items/1", state: {} }],
      [{ path: "/items/2", state: {} }],
      [],
    ],
  });
});

it("opens a URL inside a tab's route in that tab", async () => {
  await goto("/files/a/b");
  await tick();
  expect(find("sn-tabs")?.attributes.get("selection")).toBe(1);
  expect(stack(1)).toEqual(["", "Item 2", ""]);
  expect(page.url.pathname).toBe("/files/a/b");
});

it("goes to a tab's root screen when it opens the tab's URL", async () => {
  await goto("/files");
  await tick();
  expect(stack(1)).toEqual([""]);
  await goto("/items/3");
  await tick();
  expect(find("sn-tabs")?.attributes.get("selection")).toBe(2);
  expect(stack(2)).toEqual(["Item 3"]);
  back();
  await tick();
  expect(stack(2)).toEqual(["Item 3"]);
});

it("covers the tabs with a fullScreen route", async () => {
  await goto("/cover");
  await tick();
  const cover = find("fullscreencover");
  expect(cover).toBeDefined();
  expect(find("sheet")).toBeUndefined();
  expect(
    findAll("sn-screen", cover).map((screen) => screen.attributes.get("title")),
  ).toEqual(["Cover"]);
  expect(page.url.pathname).toBe("/cover");
  dispatch(cover, "presentedchange", false);
  await tick();
  expect(find("fullscreencover")).toBeUndefined();
  expect(page.url.pathname).toBe("/items/3");
});
