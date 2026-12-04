import { flushSync } from "svelte";
import { expect, it, vi } from "vitest";
import { dispatch, find, findAll, mountComponent, reset } from "./bridge.ts";

const guard = vi.hoisted(() => ({ mode: "redirect" }));
const key = "sveltenative.restorable.sveltenative.routes";
const stored = {
  tab: 2,
  stacks: [
    [],
    [{ path: "/items/1", state: {} }],
    [{ path: "/items/2", state: { picked: 2 } }],
  ],
};

vi.mock("virtual:sveltenative/routes", async () => {
  const { parseSegments } = await import("../src/kit/match.ts");
  const { redirect } = await import("../src/kit/errors.ts");
  const layout = await import("./router/src/routes/+layout.svelte");
  const rootError = await import("./router/src/routes/+error.svelte");
  const home = await import("./router/src/routes/+page.svelte");
  const login = await import("./router/Login.svelte");
  const files =
    await import("./router/src/routes/files/[...path]/+page.svelte");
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
      load: ({ url }: { url: URL }) => {
        if (url.pathname === "/items/3" && guard.mode === "redirect")
          redirect(303, "/login");
        return { user: guard.mode === "off" ? "ada" : null };
      },
    },
    routes: [
      route("/", home.default),
      route("/login", login.default),
      route("/files/[...path]", files.default),
      route("/items/[id]", item.default, itemLoad.load),
    ],
    matchers: {},
    hooks: {},
  };
});

localStorage.setItem(key, JSON.stringify(stored));
const { default: RouterTabs } = await import("./components/RouterTabs.svelte");
const { goto } = await import("@sveltenative/core/kit/navigation");
const { page } = await import("@sveltenative/core/kit/state");

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  flushSync();
}

function stacks(): Array<Array<unknown>> {
  return findAll("sn-tab").map((tab) =>
    findAll("sn-screen", tab).map((screen) => screen.attributes.get("title")),
  );
}

function savedStacks(): unknown {
  const value: unknown = JSON.parse(localStorage.getItem(key) ?? "{}");
  return typeof value === "object" && value != null && "stacks" in value
    ? value.stacks
    : null;
}

it("opens a saved tab that the guard blocks on the guard's target and keeps its stack", async () => {
  reset();
  mountComponent(RouterTabs);
  for (let attempt = 0; attempt < 40; attempt += 1) await tick();
  expect(stacks()).toEqual([["Home"], ["", "Item 1"], ["Sign in"]]);
  expect(find("sn-tabs")?.attributes.get("selection")).toBe(2);
  expect(page.url.pathname).toBe("/login");
  expect(savedStacks()).toEqual(stored.stacks);
});

it("restores the blocked tab's saved stack once the guard passes", async () => {
  guard.mode = "off";
  await goto("/", { invalidateAll: true });
  await tick();
  expect(stacks()).toEqual([["Home"], ["", "Item 1"], ["Item 3", "Item 2"]]);
  expect(savedStacks()).toEqual(stored.stacks);
  dispatch(find("sn-tabs"), "selectionchange", 2);
  await tick();
  expect(page.url.pathname).toBe("/items/2");
  expect(page.state).toEqual({ picked: 2 });
});
