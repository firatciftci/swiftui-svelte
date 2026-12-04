import { flushSync } from "svelte";
import { beforeAll, expect, it, vi } from "vitest";
import { goto } from "@sveltenative/core/kit/navigation";
import { page } from "@sveltenative/core/kit/state";
import { dispatch, find, findAll, mountComponent, reset } from "./bridge.ts";
import RouterTabs from "./components/RouterTabs.svelte";

const guard = vi.hoisted(() => ({ mode: "redirect", runs: 0 }));

vi.mock("virtual:sveltenative/routes", async () => {
  const { parseSegments } = await import("../src/kit/match.ts");
  const { error, redirect } = await import("../src/kit/errors.ts");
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
        if (url.pathname !== "/login" && guard.mode === "redirect")
          redirect(303, "/login");
        if (url.pathname !== "/login" && guard.mode === "fail")
          error(503, "Try again");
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

function failures(tab: number): Array<unknown> {
  const node = findAll("sn-tab")[tab];
  if (node == null) return [];
  return findAll("p", node)
    .filter((text) => text.attributes.get("font") === "largeTitle")
    .map((text) => text.children[0]?.text);
}

beforeAll(async () => {
  reset();
  mountComponent(RouterTabs);
  for (let attempt = 0; attempt < 40; attempt += 1) await tick();
});

it("runs the guard when a tab without a root is selected before sign-in", async () => {
  expect(stacks()).toEqual([["Sign in"], [], []]);
  const runs = guard.runs;
  dispatch(find("sn-tabs"), "selectionchange", 1);
  for (let attempt = 0; attempt < 10; attempt += 1) await tick();
  expect(guard.runs).toBeGreaterThan(runs);
  expect(stack(1)).not.toEqual([]);
});

it("shows the guard's target in the selected tab", () => {
  expect(stacks()).toEqual([["Sign in"], ["Sign in"], []]);
  expect(find("sn-tabs")?.attributes.get("selection")).toBe(1);
  expect(page.url.pathname).toBe("/login");
});

it("shows a root failure in an empty tab when it's selected", async () => {
  guard.mode = "fail";
  dispatch(find("sn-tabs"), "selectionchange", 2);
  for (let attempt = 0; attempt < 10; attempt += 1) await tick();
  expect(stack(2)).toEqual([""]);
  expect(failures(2)).toEqual(["503"]);
});

it("replaces the guard's screens with each tab's root after sign-in", async () => {
  guard.mode = "off";
  await goto("/", { invalidateAll: true });
  await tick();
  expect(stacks()).toEqual([["Home"], [""], ["Item 3"]]);
  expect(failures(1)).toEqual([]);
  expect(failures(2)).toEqual([]);
  expect(page.url.pathname).toBe("/");
});
