import { flushSync } from "svelte";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { Router } from "@sveltenative/core/kit";
import {
  back,
  goto,
  invalidate,
  invalidateAll,
  preloadData,
} from "@sveltenative/core/kit/navigation";
import { page } from "@sveltenative/core/kit/state";
import { byTestId, findAll, mountComponent, reset } from "./bridge.ts";
import { moving } from "./router/moving.ts";

const guard = vi.hoisted(() => ({ mode: "redirect", runs: 0 }));

vi.mock("virtual:sveltenative/routes", async () => {
  const { parseSegments } = await import("../src/kit/match.ts");
  const { error, redirect } = await import("../src/kit/errors.ts");
  const layout = await import("./router/src/routes/+layout.svelte");
  const rootError = await import("./router/src/routes/+error.svelte");
  const home = await import("./router/src/routes/+page.svelte");
  const login = await import("./router/Login.svelte");
  const item = await import("./router/src/routes/items/[id]/+page.svelte");
  const itemLoad = await import("./router/src/routes/items/[id]/+page.ts");
  const redirecting = await import("./router/src/routes/redirect/+page.svelte");
  const redirectLoad = await import("./router/src/routes/redirect/+page.ts");
  const moved = await import("./router/src/routes/moving/+page.svelte");
  const movedLoad = await import("./router/src/routes/moving/+page.ts");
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
        const { pathname } = url;
        guard.runs += 1;
        if (guard.mode === "loop") redirect(303, pathname);
        else if (guard.mode === "error") error(401, "Sign in first");
        else if (pathname !== "/login" && guard.mode === "redirect")
          redirect(303, "/login");
        return { user: guard.mode === "off" ? "ada" : null };
      },
    },
    routes: [
      route("/", home.default),
      route("/login", login.default),
      route("/items/[id]", item.default, itemLoad.load),
      route("/redirect", redirecting.default, redirectLoad.load),
      route("/moving", moved.default, movedLoad.load),
      route("/spin", redirecting.default, ({ url }: { url: URL }) =>
        redirect(302, url.pathname),
      ),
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

function text(id: string): string | undefined {
  return byTestId(id)?.children[0]?.text;
}

function texts(): Array<string | undefined> {
  return findAll("p").map((node) =>
    node.children.map((child) => child.text).join(""),
  );
}

async function home(): Promise<void> {
  guard.mode = "off";
  while (titles().length > 1) {
    back();
    await tick();
  }
  await goto("/", { replaceState: true, invalidateAll: true });
  await tick();
}

beforeAll(async () => {
  reset();
  mountComponent(Router);
  for (let attempt = 0; attempt < 20 && titles().length === 0; attempt += 1) {
    await tick();
  }
});

afterEach(async () => {
  moving.redirectTo = null;
  await home();
});

it("follows a redirect from the root layout's load on the first load", () => {
  expect(titles()).toEqual(["Sign in"]);
  expect(page.url.pathname).toBe("/login");
  expect(text("login")).toBe("Sign in as nobody");
  expect(byTestId("root-layout")).toBeDefined();
  expect(byTestId("home")).toBeUndefined();
});

it("reruns a root load that reads the URL on each navigation", async () => {
  expect(titles()).toEqual(["Home"]);
  const runs = guard.runs;
  await goto("/items/1");
  await tick();
  expect(guard.runs).toBe(runs + 1);
  expect(page.data.user).toBe("ada");
  guard.mode = "redirect";
  await goto("/items/2");
  await tick();
  expect(titles()).toEqual(["Home", "Item 1", "Sign in"]);
  expect(page.url.pathname).toBe("/login");
  expect(text("login")).toBe("Sign in as nobody");
});

it("reruns the root guard on Back and follows its redirect", async () => {
  await goto("/items/1");
  await tick();
  expect(page.data.user).toBe("ada");
  guard.mode = "redirect";
  await invalidateAll();
  await tick();
  expect(titles()).toEqual(["Home", "Sign in"]);
  const runs = guard.runs;
  back();
  await tick();
  expect(guard.runs).toBe(runs + 2);
  expect(titles()).toEqual(["Home", "Sign in"]);
  expect(page.url.pathname).toBe("/login");
  expect(text("login")).toBe("Sign in as nobody");
  guard.mode = "off";
  await goto("/items/1");
  await tick();
  back();
  await tick();
  expect(guard.runs).toBe(runs + 4);
  expect(page.url.pathname).toBe("/login");
  expect(page.data.user).toBe("ada");
});

it("follows a root redirect when invalidateAll reruns the root load", async () => {
  await goto("/items/1");
  await tick();
  guard.mode = "redirect";
  await invalidateAll();
  await tick();
  expect(titles()).toEqual(["Home", "Sign in"]);
  expect(page.url.pathname).toBe("/login");
});

it("follows a root redirect from a goto with invalidateAll, then reruns the open screens once", async () => {
  await goto("/items/1");
  await tick();
  guard.mode = "redirect";
  const before = text("item");
  await goto("/items/2", { invalidateAll: true });
  await tick();
  expect(titles()).toEqual(["Home", "Item 1", "Sign in"]);
  const runs = Number(before?.split(" ").at(-2));
  expect(texts()).toContain(`Item 1 loaded ${String(runs + 1)} times`);
});

it("reruns no open screen when invalidateAll's root load redirects or fails", async () => {
  await goto("/items/1");
  await goto("/items/2");
  await tick();
  const before = texts().find((line) => line?.startsWith("Item 1") === true);
  guard.mode = "redirect";
  await invalidateAll();
  await tick();
  expect(titles()).toEqual(["Home", "Item 1", "Sign in"]);
  expect(texts()).toContain(before);
  guard.mode = "error";
  await invalidateAll();
  await tick();
  expect(page.status).toBe(401);
  expect(texts()).toContain(before);
});

it("shows the error screen without the root layout when the root load fails", async () => {
  guard.mode = "error";
  await goto("/items/2");
  await tick();
  expect(titles()).toEqual(["Home", ""]);
  expect(page.status).toBe(401);
  expect(page.error?.message).toBe("Sign in first");
  expect(texts()).toContain("401");
  expect(texts()).toContain("Sign in first");
  expect(byTestId("root-layout")).toBeUndefined();
  expect(byTestId("root-error")).toBeUndefined();
  guard.mode = "off";
  await goto("/items/3");
  await tick();
  expect(byTestId("root-layout")).toBeDefined();
  expect(titles()).toEqual(["Home", "", "Item 3"]);
});

it("shows the root error when invalidateAll reruns a failing root load", async () => {
  await goto("/items/1");
  await tick();
  guard.mode = "error";
  await invalidateAll();
  await tick();
  expect(page.status).toBe(401);
  expect(byTestId("root-layout")).toBeUndefined();
  guard.mode = "off";
  await invalidateAll();
  await tick();
  expect(byTestId("root-layout")).toBeDefined();
  expect(page.status).toBe(200);
  expect(titles()).toEqual(["Home", "Item 1"]);
});

it("stops a root redirect loop after 20 redirects with a 500", async () => {
  guard.mode = "loop";
  const runs = guard.runs;
  await goto("/items/1");
  await tick();
  expect(guard.runs).toBe(runs + 21);
  expect(page.status).toBe(500);
  expect(page.error?.message).toBe("Internal Error");
  expect(byTestId("root-layout")).toBeUndefined();
  expect(texts()).toContain("Internal Error");
});

it("stops a page redirect loop after 20 redirects with the root error page", async () => {
  await goto("/spin");
  await tick();
  expect(page.status).toBe(500);
  expect(text("root-error")).toBe("500 Internal Error");
  expect(byTestId("root-layout")).toBeDefined();
});

it("keeps page redirects, page errors, and Back as they were", async () => {
  const runs = guard.runs;
  await goto("/items/1");
  await goto("/redirect?to=/items/2");
  await tick();
  expect(titles()).toEqual(["Home", "Item 1", "Item 2"]);
  back();
  await tick();
  expect(titles()).toEqual(["Home", "Item 1"]);
  expect(page.url.pathname).toBe("/items/1");
  await goto("/items/9");
  await tick();
  expect(text("root-error")).toBe("404 No such item");
  expect(byTestId("root-layout")).toBeDefined();
  expect(guard.runs).toBe(runs + 5);
});

it("reruns only the matching page loads with invalidate", async () => {
  await goto("/items/1");
  await tick();
  const runs = guard.runs;
  const before = Number(text("item")?.split(" ").at(-2));
  await invalidate("app:items");
  await tick();
  expect(text("item")).toBe(`Item 1 loaded ${String(before + 1)} times`);
  expect(guard.runs).toBe(runs);
});

it("replaces a refreshed screen in place when its page load redirects", async () => {
  await goto("/moving");
  await goto("/items/1");
  await tick();
  moving.redirectTo = "/items/2";
  await invalidate("app:moving");
  await tick();
  expect(titles()).toEqual(["Home", "Item 2", "Item 1"]);
  expect(page.url.pathname).toBe("/items/1");
});

it("runs a root load that reads the URL when it preloads data", async () => {
  const runs = guard.runs;
  await expect(preloadData("/items/2")).resolves.toMatchObject({
    type: "loaded",
    status: 200,
    data: { id: 2, user: "ada" },
  });
  expect(guard.runs).toBe(runs + 1);
  await goto("/items/2");
  await tick();
  expect(guard.runs).toBe(runs + 1);
  expect(titles()).toEqual(["Home", "Item 2"]);
  await expect(preloadData("/redirect")).resolves.toEqual({
    type: "redirect",
    location: "/",
  });
  guard.mode = "redirect";
  await expect(preloadData("/items/1")).resolves.toEqual({
    type: "redirect",
    location: "/login",
  });
  guard.mode = "error";
  await expect(preloadData("/items/3")).resolves.toEqual({
    type: "loaded",
    status: 401,
    data: {},
  });
  expect(titles()).toEqual(["Home", "Item 2"]);
  expect(page.data.user).toBe("ada");
});
