import { flushSync } from "svelte";
import { expect, it, vi } from "vitest";
import { Router } from "@sveltenative/swiftui/kit";
import { goto } from "@sveltenative/swiftui/kit/navigation";
import { findAll, mountComponent, reset } from "./bridge.ts";

vi.mock("virtual:sveltenative/routes", async () => {
  const { parseSegments } = await import("../src/kit/match.ts");
  const page = await import("./router/src/routes/items/[id]/+page.svelte");
  const module = await import("./router/src/routes/items/[id]/+page.ts");
  return {
    root: { id: "/" },
    routes: [
      {
        id: "/items/[id]",
        segments: parseSegments("/items/[id]"),
        levels: [],
        page: {
          component: page.default,
          load: module.load,
          presentation: "page",
        },
      },
    ],
    matchers: {},
    hooks: {},
  };
});

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  flushSync();
}

function titles(): Array<unknown> {
  return findAll("sn-screen").map((screen) => screen.attributes.get("title"));
}

it("starts without a screen when the app has no / route, and saves its first screen", async () => {
  reset();
  const unmount = mountComponent(Router);
  await tick();
  await tick();
  expect(titles()).toEqual([]);
  await goto("/items/2");
  await tick();
  expect(titles()).toEqual(["Item 2"]);
  expect(
    localStorage.getItem("sveltenative.restorable.sveltenative.routes"),
  ).toBe(
    JSON.stringify({ tab: 0, stacks: [[{ path: "/items/2", state: {} }]] }),
  );
  unmount();
});
