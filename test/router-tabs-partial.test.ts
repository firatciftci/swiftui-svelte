import { flushSync } from "svelte";
import { beforeAll, expect, it, vi } from "vitest";
import { goto } from "@sveltenative/core/kit/navigation";
import { page } from "@sveltenative/core/kit/state";
import { dispatch, find, findAll, mountComponent, reset } from "./bridge.ts";
import RouterTabs from "./components/RouterTabs.svelte";

const guard = vi.hoisted(() => ({ mode: "redirect", runs: 0 }));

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
        guard.runs += 1;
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

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  flushSync();
}

function stack(tab: number): Array<unknown> {
  const node = findAll("sn-tab")[tab];
  if (node == null) return [];
  return findAll("sn-screen", node).map((screen) =>
    screen.attributes.get("title"),
  );
}

function stacks(): Array<Array<unknown>> {
  return [stack(0), stack(1), stack(2)];
}

beforeAll(async () => {
  reset();
  mountComponent(RouterTabs);
  for (let attempt = 0; attempt < 40; attempt += 1) await tick();
});

it("starts a partly guarded tab app on its first tab with the public tabs filled", () => {
  expect(stacks()).toEqual([["Home"], [""], []]);
  expect(page.url.pathname).toBe("/");
});

it("doesn't rerun the blocked tab's root load on other navigations", async () => {
  const runs = guard.runs;
  await goto("/items/1");
  await tick();
  expect(stacks()).toEqual([["Home", "Item 1"], [""], []]);
  expect(guard.runs).toBe(runs + 1);
});

it("runs the guard when the blocked tab is selected", async () => {
  const runs = guard.runs;
  dispatch(find("sn-tabs"), "selectionchange", 2);
  for (let attempt = 0; attempt < 10; attempt += 1) await tick();
  expect(guard.runs).toBe(runs + 2);
  expect(stacks()).toEqual([["Home", "Item 1"], [""], ["Sign in"]]);
  expect(page.url.pathname).toBe("/login");
});

it("gives the blocked tab its root after sign-in", async () => {
  guard.mode = "off";
  await goto("/", { invalidateAll: true });
  await tick();
  expect(stacks()).toEqual([["Home"], [""], ["Item 3"]]);
  expect(page.url.pathname).toBe("/");
});
