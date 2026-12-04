import { flushSync } from "svelte";
import { beforeAll, expect, it, vi } from "vitest";
import { Router } from "@sveltenative/core/kit";
import { goto } from "@sveltenative/core/kit/navigation";
import { page } from "@sveltenative/core/kit/state";
import { findAll, mountComponent, reset } from "./bridge.ts";

const gate = vi.hoisted(() => ({ slow: null as null | Promise<void> }));

vi.mock("virtual:sveltenative/routes", async () => {
  const { parseSegments } = await import("../src/kit/match.ts");
  const layout = await import("./router/src/routes/+layout.svelte");
  const rootError = await import("./router/src/routes/+error.svelte");
  const home = await import("./router/src/routes/+page.svelte");
  const item = await import("./router/src/routes/items/[id]/+page.svelte");
  const itemLoad = await import("./router/src/routes/items/[id]/+page.ts");
  const route = (
    id: string,
    component: unknown,
    load?: unknown,
  ): Record<string, unknown> => ({
    id,
    segments: parseSegments(id),
    levels: [],
    page: { component, load, presentation: "page" },
  });
  return {
    root: {
      id: "/",
      layout: layout.default,
      error: rootError.default,
      load: async ({ url }: { url: URL }) => {
        const { pathname } = url;
        if (pathname === "/items/2" && gate.slow != null) await gate.slow;
        return { where: pathname };
      },
    },
    routes: [
      route("/", home.default),
      route("/items/[id]", item.default, itemLoad.load),
    ],
    matchers: {},
    hooks: {},
  };
});

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  flushSync();
}

beforeAll(async () => {
  reset();
  mountComponent(Router);
  for (let attempt = 0; attempt < 20; attempt += 1) await tick();
});

it("keeps the root data of the navigation that won", async () => {
  const { promise, resolve } = Promise.withResolvers<void>();
  gate.slow = promise;
  const slow = goto("/items/2");
  await tick();
  await goto("/items/1");
  await tick();
  resolve();
  await slow;
  await tick();
  expect(
    findAll("sn-screen").map((screen) => screen.attributes.get("title")),
  ).toEqual(["Home", "Item 1"]);
  expect(page.url.pathname).toBe("/items/1");
  expect(page.data.where).toBe("/items/1");
});
