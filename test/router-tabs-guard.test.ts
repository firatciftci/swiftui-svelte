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

it("shows the root guard's redirect at start without making it a tab root", () => {
  expect(stacks()).toEqual([["Sign in"], [], []]);
  expect(page.url.pathname).toBe("/login");
});

it("gives every tab its root once the guard passes", async () => {
  guard.mode = "off";
  await goto("/", { invalidateAll: true });
  await tick();
  expect(stacks()).toEqual([["Home"], [""], ["Item 3"]]);
  expect(page.url.pathname).toBe("/");
  expect(page.data.user).toBe("ada");
});

it("reruns a root load that reads the URL when a tab is selected", async () => {
  const runs = guard.runs;
  dispatch(find("sn-tabs"), "selectionchange", 1);
  await tick();
  expect(page.url.pathname).toBe("/files");
  expect(guard.runs).toBe(runs + 1);
  guard.mode = "redirect";
  dispatch(find("sn-tabs"), "selectionchange", 2);
  await tick();
  expect(guard.runs).toBe(runs + 3);
  expect(stack(2)).toEqual(["Item 3", "Sign in"]);
  expect(page.url.pathname).toBe("/login");
});
