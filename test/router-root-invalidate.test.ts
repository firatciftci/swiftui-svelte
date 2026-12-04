import { flushSync } from "svelte";
import { beforeAll, expect, it, vi } from "vitest";
import { invalidateAll } from "@sveltenative/core/kit/navigation";
import { page } from "@sveltenative/core/kit/state";
import { dispatch, find, mountComponent, reset } from "./bridge.ts";
import RouterTabs from "./components/RouterTabs.svelte";

const session = vi.hoisted(() => ({
  user: "ada",
  gate: null as Promise<void> | null,
}));

vi.mock("virtual:sveltenative/routes", async () => {
  const { parseSegments } = await import("../src/kit/match.ts");
  const layout = await import("./router/src/routes/+layout.svelte");
  const rootError = await import("./router/src/routes/+error.svelte");
  const home = await import("./router/src/routes/+page.svelte");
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
      load: async () => {
        const { user, gate } = session;
        if (gate != null) await gate;
        return { user };
      },
    },
    routes: [
      route("/", home.default),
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

beforeAll(async () => {
  reset();
  mountComponent(RouterTabs);
  for (let attempt = 0; attempt < 40; attempt += 1) await tick();
});

it("keeps invalidateAll's root data when a tab is selected while it loads", async () => {
  expect(page.data.user).toBe("ada");
  const { promise, resolve } = Promise.withResolvers<void>();
  session.gate = promise;
  session.user = "grace";
  const invalidating = invalidateAll();
  await tick();
  dispatch(find("sn-tabs"), "selectionchange", 1);
  await tick();
  session.gate = null;
  resolve();
  await invalidating;
  await tick();
  expect(page.url.pathname).toBe("/files");
  expect(page.data.user).toBe("grace");
});
