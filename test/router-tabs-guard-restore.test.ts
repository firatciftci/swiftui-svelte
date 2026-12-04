import { flushSync } from "svelte";
import { expect, it, vi } from "vitest";
import { find, findAll, mountComponent, reset } from "./bridge.ts";

const guard = vi.hoisted(() => ({ mode: "redirect" }));
const key = "sveltenative.restorable.sveltenative.routes";
const stored = {
  tab: 1,
  stacks: [
    [{ path: "/items/1", state: {} }],
    [{ path: "/items/2", state: { picked: 2 } }],
    [],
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
        if (url.pathname !== "/login" && guard.mode === "redirect")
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

it("keeps the saved tab stacks through a guarded start and restores them after sign-in", async () => {
  reset();
  mountComponent(RouterTabs);
  for (let attempt = 0; attempt < 40; attempt += 1) await tick();
  expect(stacks()).toEqual([["Sign in"], [], []]);
  expect(savedStacks()).toEqual(stored.stacks);
  guard.mode = "off";
  await goto("/", { invalidateAll: true });
  await tick();
  expect(stacks()).toEqual([["Home"], ["", "Item 2"], ["Item 3"]]);
  expect(savedStacks()).toEqual([[], stored.stacks[1], []]);
  expect(find("sn-tabs")?.attributes.get("selection")).toBe(0);
  expect(page.url.pathname).toBe("/");
});
