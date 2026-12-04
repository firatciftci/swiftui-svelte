import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { flushSync } from "svelte";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Matchers } from "@sveltenative/core/kit/match";
import { history } from "@sveltenative/core/kit";
import {
  compareSegments,
  matchSegments,
  parseSegments,
  resolveRoute,
} from "@sveltenative/core/kit/match";
import {
  back,
  goto,
  invalidate,
  popToRoot,
  preloadCode,
  refreshAll,
} from "@sveltenative/core/kit/navigation";
import { resolve } from "@sveltenative/core/kit/paths";
import { navigating, page } from "@sveltenative/core/kit/state";
import type { AfterNavigate, BeforeNavigate } from "../src/kit/types.ts";
import { hooks } from "../src/kit/client.svelte.ts";
import Router from "../src/kit/Router.svelte";
import { routesModule } from "../src/routes.ts";
import {
  byTestId,
  dispatch,
  find,
  findAll,
  mountComponent,
  reset,
} from "./bridge.ts";
import { moving } from "./router/moving.ts";

const matchers: Matchers = { digits: (value) => /^\d+$/.test(value) };

function match(
  pattern: string,
  pathname: string,
): Record<string, string | undefined> | null {
  return matchSegments(parseSegments(pattern), pathname, matchers);
}

function cancel(navigation: BeforeNavigate): void {
  navigation.cancel();
}

function stay(navigation: BeforeNavigate): void {
  if (navigation.to?.url.pathname === "/") navigation.cancel();
}

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  flushSync();
}

function text(id: string): string | undefined {
  return byTestId(id)?.children[0]?.text;
}

async function advance(milliseconds: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(milliseconds);
  flushSync();
}

afterEach(() => {
  vi.useRealTimers();
});

function spinning(): Array<unknown> {
  return findAll("sn-screen")
    .filter((screen) =>
      screen.children.some(
        (child) =>
          child.kind === "element" &&
          child.name === "sn-toolbar" &&
          find("progress", child) != null,
      ),
    )
    .map((screen) => screen.attributes.get("title"));
}

function items(): Array<string | undefined> {
  return findAll("p")
    .filter((node) => node.attributes.get("testid") === "item")
    .map((node) => node.children[0]?.text);
}

function titles(): Array<unknown> {
  return findAll("sn-screen").map((screen) => screen.attributes.get("title"));
}

describe("route patterns", () => {
  it("matches static, rest, optional, and matcher segments", () => {
    expect(match("/files/[...path]", "/files/a/b")).toEqual({ path: "a/b" });
    expect(match("/[[lang]]", "/")).toEqual({ lang: undefined });
    expect(match("/[[lang]]", "/tr")).toEqual({ lang: "tr" });
    expect(match("/digits/[id=digits]", "/digits/12")).toEqual({ id: "12" });
    expect(match("/digits/[id=digits]", "/digits/ab")).toBeNull();
    expect(match("/items/[id]", "/items/a%20b")).toEqual({ id: "a b" });
    expect(match("/items/[id]", "/items")).toBeNull();
  });

  it("ranks static segments above dynamic ones and rest segments last", () => {
    const patterns = [
      "/[...rest]",
      "/[[x]]",
      "/[slug]",
      "/files/[...rest]",
      "/digits/[id=digits]",
      "/about",
    ];
    const sorted = patterns.toSorted((left, right) =>
      compareSegments(parseSegments(left), parseSegments(right)),
    );
    expect(sorted).toEqual([
      "/about",
      "/digits/[id=digits]",
      "/files/[...rest]",
      "/[slug]",
      "/[[x]]",
      "/[...rest]",
    ]);
  });

  it("resolves route IDs to paths", () => {
    expect(resolve("/items/[id]", { id: "7" })).toBe("/items/7");
    expect(resolve("/about")).toBe("/about");
    expect(resolve("/files/[...path]", { path: "a/b" })).toBe("/files/a/b");
    expect(resolve("/optional/[[page]]")).toBe("/optional");
    expect(resolve("/optional/[[page]]", { page: "2" })).toBe("/optional/2");
    expect(resolve("/about?tab=2")).toBe("/about?tab=2");
    expect(resolve("/")).toBe("/");
  });

  it("resolves the first route that matches", () => {
    const routes = ["/items/[id]", "/items/new"].map((id) => ({
      segments: parseSegments(id),
      id,
    }));
    const sorted = routes.toSorted((left, right) =>
      compareSegments(left.segments, right.segments),
    );
    expect(resolveRoute(sorted, "/items/new", matchers)?.route.id).toBe(
      "/items/new",
    );
    expect(resolveRoute(sorted, "/items/7", matchers)?.route.id).toBe(
      "/items/[id]",
    );
  });
});

describe("route generation", () => {
  it("emits the routes in rank order with their layouts, loads, and matchers", () => {
    const source = path.resolve("test/router/src");
    const code = routesModule(process.cwd(), source);
    expect(code).toContain('id: "/items/[id]"');
    expect(code).toContain('"digits": m');
    expect(code.indexOf('id: "/about"')).toBeLessThan(
      code.indexOf('id: "/items/[id]"'),
    );
    expect(code).toContain('presentation: "sheet"');
    expect(code).toContain("layout: m");
  });

  it("exports the hooks from hooks.client.ts", () => {
    const root = mkdtempSync(path.join(tmpdir(), "sveltenative-routes-"));
    mkdirSync(path.join(root, "src", "routes"), { recursive: true });
    writeFileSync(
      path.join(root, "src", "routes", "+page.svelte"),
      "<p>x</p>\n",
    );
    const source = path.join(root, "src");
    expect(routesModule(root, source)).toContain("export const hooks = {};");
    writeFileSync(
      path.join(source, "hooks.client.ts"),
      "export const init = (): void => {};\n",
    );
    expect(routesModule(root, source)).toMatch(
      /import \* as (m\d+) from "\/src\/hooks\.client\.ts";[\s\S]*export const hooks = \{ init: \1\.init, handleError: \1\.handleError \};/,
    );
  });

  it("reads load and presentation from the modules' exports", () => {
    const root = mkdtempSync(path.join(tmpdir(), "sveltenative-routes-"));
    const files: Record<string, string> = {
      "aliased/+page.svelte": "<p>x</p>\n",
      "aliased/+page.ts":
        "// export const load = () => ({});\nconst read = (): { a: number } => ({ a: 1 });\nexport { read as load };\n",
      "commented/+page.svelte": "<p>x</p>\n",
      "commented/+page.ts":
        "/* export const load = () => ({}); */\nexport const loaded = true;\n",
      "cover/+page.svelte":
        '<script module lang="ts">\n  const presentation = "fullScreen" as const;\n  export { presentation };\n</script>\n\n<p>x</p>\n',
      "sheet/+page.svelte":
        '<script module lang="ts">\n  export const presentation = `sheet` satisfies string;\n</script>\n\n<p>x</p>\n',
      "plain/+page.svelte":
        '<!-- export const presentation = "sheet"; -->\n<script lang="ts">\n  const text = \'export const presentation = "sheet"\';\n</script>\n\n<p>{text}</p>\n',
    };
    for (const [file, code] of Object.entries(files)) {
      const target = path.join(root, "src", "routes", file);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, code);
    }
    const code = routesModule(root, path.join(root, "src"));
    const route = (id: string): string =>
      code.slice(code.indexOf(`id: "${id}"`)).split("\n  },", 1)[0] ?? "";
    expect(route("/aliased")).toContain(".load,");
    expect(route("/commented")).not.toContain(".load,");
    expect(route("/cover")).toContain('presentation: "fullScreen"');
    expect(route("/sheet")).toContain('presentation: "sheet"');
    expect(route("/plain")).toContain('presentation: "page"');
  });

  it("rejects server route files", () => {
    for (const name of ["+page.server.ts", "+layout.server.js", "+server.ts"]) {
      const root = mkdtempSync(path.join(tmpdir(), "sveltenative-routes-"));
      const directory = path.join(root, "src", "routes", "items");
      mkdirSync(directory, { recursive: true });
      writeFileSync(path.join(directory, "+page.svelte"), "<p>x</p>\n");
      writeFileSync(path.join(directory, name), "export {};\n");
      const generate = (): string => routesModule(root, path.join(root, "src"));
      expect(generate).toThrow(name);
      expect(generate).toThrow(/no server/);
    }
  });

  it("rejects a presentation that isn't a known string", () => {
    const root = mkdtempSync(path.join(tmpdir(), "sveltenative-routes-"));
    const directory = path.join(root, "src", "routes", "modal");
    mkdirSync(directory, { recursive: true });
    writeFileSync(
      path.join(directory, "+page.svelte"),
      '<script module lang="ts">\n  export const presentation = "modal";\n</script>\n\n<p>x</p>\n',
    );
    expect(() => routesModule(root, path.join(root, "src"))).toThrow(
      /presentation/,
    );
  });

  it("rejects routes that match the same URLs", () => {
    const root = mkdtempSync(path.join(tmpdir(), "sveltenative-routes-"));
    for (const group of ["(a)", "(b)"]) {
      const directory = path.join(root, "src", "routes", group, "x");
      mkdirSync(directory, { recursive: true });
      writeFileSync(path.join(directory, "+page.svelte"), "<p>x</p>\n");
    }
    expect(() => routesModule(root, path.join(root, "src"))).toThrow(
      /conflict/,
    );
  });

  it("rejects a matcher that has no file in params", () => {
    const root = mkdtempSync(path.join(tmpdir(), "sveltenative-routes-"));
    const directory = path.join(root, "src", "routes", "[id=missing]");
    mkdirSync(directory, { recursive: true });
    writeFileSync(path.join(directory, "+page.svelte"), "<p>x</p>\n");
    expect(() => routesModule(root, path.join(root, "src"))).toThrow(
      /matcher missing/,
    );
  });
});

describe("router", () => {
  let unmount: (() => void) | undefined;

  beforeAll(async () => {
    reset();
    unmount = mountComponent(Router);
    await tick();
  });

  afterEach(async () => {
    while (findAll("sn-screen").length > 1 || find("dialog") != null) {
      if (find("dialog") != null) dispatch(find("dialog"), "cancel");
      else dispatch(find("sn-stack"), "pop", 0);
      await tick();
    }
  });

  it("renders the root route with its layout and screen title", () => {
    expect(text("home")).toBe("Home");
    expect(byTestId("root-layout")).toBeDefined();
    expect(titles()).toEqual(["Home"]);
  });

  it("pushes a route, exposes it on page, and pops it from the native stack", async () => {
    await goto("/items/2");
    await tick();
    expect(titles()).toEqual(["Home", "Item 2"]);
    expect(page.url.pathname).toBe("/items/2");
    expect(page.route.id).toBe("/items/[id]");
    expect(page.params.id).toBe("2");
    expect(text("item")).toBe("Item 2 loaded 1 times");
    dispatch(find("sn-stack"), "pop", 0);
    await tick();
    expect(titles()).toEqual(["Home"]);
    expect(page.url.pathname).toBe("/");
  });

  it("replaces the top screen with replaceState", async () => {
    await goto("/items/1");
    await goto("/items/3", { replaceState: true });
    await tick();
    expect(titles()).toEqual(["Home", "Item 3"]);
    back();
    await tick();
    expect(titles()).toEqual(["Home"]);
  });

  it("pops every pushed screen with popToRoot", async () => {
    await goto("/items/1");
    await goto("/items/2");
    await tick();
    expect(titles()).toEqual(["Home", "Item 1", "Item 2"]);
    popToRoot();
    await tick();
    expect(titles()).toEqual(["Home"]);
    expect(page.url.pathname).toBe("/");
  });

  it("renders the root error page with the status when a load fails", async () => {
    await goto("/items/9");
    await tick();
    expect(text("root-error")).toBe("404 No such item");
    expect(page.status).toBe(404);
    expect(page.error?.message).toBe("No such item");
    expect(byTestId("root-layout")).toBeDefined();
  });

  it("renders the nearest error page inside the layouts above it", async () => {
    await goto("/nested/missing");
    await tick();
    expect(text("nested-error")).toBe("Nested error 404");
    expect(byTestId("nested-layout")).toBeUndefined();
    expect(byTestId("root-layout")).toBeDefined();
  });

  it("renders a 404 for unknown routes and a 500 for thrown errors", async () => {
    await goto("/nope");
    await tick();
    expect(text("root-error")).toBe("404 Not Found");
    await goto("/broken");
    await tick();
    expect(text("root-error")).toBe("500 Internal Error");
  });

  it("follows redirects from load", async () => {
    await goto("/redirect");
    await tick();
    expect(text("home")).toBe("Home");
    expect(titles()).toEqual(["Home"]);
  });

  it("matches parameters with matchers and rest segments", async () => {
    await goto("/digits/12");
    await tick();
    expect(text("digits")).toBe("Digits 12");
    await goto("/digits/ab");
    await tick();
    expect(text("root-error")).toBe("404 Not Found");
    await goto("/files/a/b");
    await tick();
    expect(text("files")).toBe("a/b");
  });

  it("presents sheet routes over the current screen with their group layout", async () => {
    await goto("/about");
    await tick();
    expect(find("dialog")).toBeDefined();
    expect(text("about")).toBe("About this app");
    expect(text("static-layout")).toBe("Static layout");
    dispatch(find("dialog"), "cancel");
    await tick();
    expect(find("dialog")).toBeUndefined();
  });

  it("reruns loads that depend on an invalidated key", async () => {
    await goto("/items/1");
    await tick();
    const before = text("item");
    await invalidate("app:items");
    await tick();
    expect(text("item")).not.toBe(before);
  });

  it("titles a sheet with the page that replaced the one it showed", async () => {
    await goto("/about");
    await tick();
    expect(titles().at(-1)).toBe("About");
    await goto("/help");
    await tick();
    expect(text("help")).toBe("Help");
    expect(titles().at(-1)).toBe("Help");
    expect(history.entries.at(-1)?.title).toBe("Help");
  });

  it("reruns loads that fetched an invalidated URL", async () => {
    const fetched: Array<string> = [];
    vi.stubGlobal("fetch", async (input: string | URL | Request) => {
      fetched.push(String(input));
      return new Response("7");
    });
    try {
      await goto("/fetched");
      await tick();
      expect(text("fetched")).toBe("Fetched run 1");
      await invalidate("https://api.example.com/count");
      await tick();
      expect(text("fetched")).toBe("Fetched run 1");
      await invalidate("https://api.example.com/count?page=1");
      await tick();
      expect(text("fetched")).toBe("Fetched run 2");
      await invalidate(new URL("https://api.example.com/count?page=1"));
      await tick();
      expect(text("fetched")).toBe("Fetched run 3");
      await invalidate((url) => url.hostname === "api.example.com");
      await tick();
      expect(text("fetched")).toBe("Fetched run 4");
      await invalidate((url) => url.hostname === "other.example.com");
      await tick();
      expect(text("fetched")).toBe("Fetched run 4");
      expect(fetched).toHaveLength(4);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("matches depends keys in invalidate predicates", async () => {
    await goto("/items/1");
    await tick();
    const before = text("item");
    await invalidate(
      (url) => url.protocol === "app:" && url.pathname === "items",
    );
    await tick();
    expect(text("item")).not.toBe(before);
  });

  it("keeps the state passed to goto on page.state for that screen", async () => {
    await goto("/items/1", { state: { picked: 3 } });
    await tick();
    expect(page.state).toEqual({ picked: 3 });
    await goto("/items/2");
    await tick();
    expect(page.state).toEqual({});
    back();
    await tick();
    expect(page.state).toEqual({ picked: 3 });
    expect(
      JSON.parse(
        localStorage.getItem("sveltenative.restorable.sveltenative.routes") ??
          "null",
      ),
    ).toEqual({
      tab: 0,
      stacks: [[{ path: "/items/1", state: { picked: 3 } }]],
    });
  });

  it("reruns the loads of every open screen with goto's invalidateAll", async () => {
    await goto("/items/1");
    await tick();
    const [below] = items();
    await goto("/items/2");
    await tick();
    expect(items()[0]).toBe(below);
    await goto("/items/3", { invalidateAll: true });
    await tick();
    expect(titles()).toEqual(["Home", "Item 1", "Item 2", "Item 3"]);
    expect(items()[0]).not.toBe(below);
  });

  it("reruns loads with refreshAll unless told to skip them", async () => {
    await goto("/items/1");
    await tick();
    const before = text("item");
    await refreshAll({ includeLoadFunctions: false });
    await tick();
    expect(text("item")).toBe(before);
    await refreshAll();
    await tick();
    expect(text("item")).not.toBe(before);
  });

  it("preloads the code for routes and rejects URLs outside the app", async () => {
    await expect(preloadCode("/items/1")).resolves.toBeUndefined();
    await expect(preloadCode("https://svelte.dev/docs")).rejects.toThrow(
      /links\.open/,
    );
  });

  it("lists the open screens with their titles in history", async () => {
    expect(history.previous).toBeNull();
    await goto("/items/1");
    await tick();
    expect(
      history.entries.map((entry) => [
        entry.url.pathname,
        entry.route.id,
        entry.title,
      ]),
    ).toEqual([
      ["/", "/", "Home"],
      ["/items/1", "/items/[id]", "Item 1"],
    ]);
    expect(history.previous?.title).toBe("Home");
    await goto("/about");
    await tick();
    expect(history.entries.at(-1)?.title).toBe("About");
    expect(history.previous?.url.pathname).toBe("/items/1");
  });

  it("resolves deep links through the router", async () => {
    globalThis.__svelteAppEvent("openurl", "route:/items/3");
    await new Promise((resolve) => setTimeout(resolve, 10));
    await tick();
    expect(titles()).toEqual(["Home", "Item 3"]);
  });

  it("cancels a navigation from beforeNavigate until the screen that added it closes", async () => {
    await goto("/guarded");
    await tick();
    await goto("/items/1");
    await tick();
    expect(titles()).toEqual(["Home", "Guarded"]);
    back();
    await tick();
    await goto("/items/1");
    await tick();
    expect(titles()).toEqual(["Home", "Item 1"]);
  });

  it("runs the navigation hooks with popstate for every way back", async () => {
    const seen: Array<string> = [];
    const describe = (
      hook: string,
      navigation: AfterNavigate | BeforeNavigate,
    ): void => {
      seen.push(
        `${hook} ${navigation.type} ${navigation.from?.url.pathname} ${navigation.to?.url.pathname}`,
      );
    };
    const before = (navigation: BeforeNavigate): void =>
      describe("before", navigation);
    const during = (navigation: AfterNavigate): void =>
      describe("on", navigation);
    const after = (navigation: AfterNavigate): void =>
      describe("after", navigation);
    hooks.before.add(before);
    hooks.onNavigate.add(during);
    hooks.after.add(after);
    const expectSeen = async (
      move: () => void,
      expected: Array<string>,
    ): Promise<void> => {
      seen.length = 0;
      move();
      await tick();
      expect(seen).toEqual(expected);
    };
    try {
      await goto("/items/1");
      await goto("/items/2");
      await tick();
      await expectSeen(
        () => dispatch(find("sn-stack"), "pop", 1),
        ["after popstate /items/2 /items/1"],
      );
      await expectSeen(back, [
        "before popstate /items/1 /",
        "on popstate /items/1 /",
        "after popstate /items/1 /",
      ]);
      await goto("/about");
      await tick();
      await expectSeen(
        () => dispatch(find("dialog"), "cancel"),
        ["after popstate /about /"],
      );
      await goto("/about");
      await tick();
      await expectSeen(back, [
        "before popstate /about /",
        "on popstate /about /",
        "after popstate /about /",
      ]);
      await goto("/items/1");
      await goto("/items/2");
      await tick();
      await expectSeen(popToRoot, [
        "before popstate /items/2 /",
        "on popstate /items/2 /",
        "after popstate /items/2 /",
      ]);
      await expectSeen(back, []);
    } finally {
      hooks.before.delete(before);
      hooks.onNavigate.delete(during);
      hooks.after.delete(after);
    }
  });

  it("keeps the screen when beforeNavigate cancels going back", async () => {
    await goto("/items/1");
    await tick();
    hooks.before.add(cancel);
    try {
      back();
      await tick();
      expect(titles()).toEqual(["Home", "Item 1"]);
      popToRoot();
      await tick();
      expect(titles()).toEqual(["Home", "Item 1"]);
    } finally {
      hooks.before.delete(cancel);
    }
    back();
    await tick();
    expect(titles()).toEqual(["Home"]);
  });

  it("keeps the result of the latest refresh when refreshes overlap", async () => {
    await goto("/moving");
    await tick();
    const first = Number(text("moving")?.split(" ").at(-1));
    moving.delays = [40, 0];
    await Promise.all([invalidate("app:moving"), invalidate("app:moving")]);
    await tick();
    expect(text("moving")).toBe(`Moving run ${first + 2}`);
  });

  it("pushes the redirect target over the screen that navigated", async () => {
    await goto("/moving");
    moving.redirectTo = "/items/2";
    try {
      await goto("/items/1");
      await goto("/moving");
      await tick();
      expect(titles()).toEqual(["Home", "Moving", "Item 1", "Item 2"]);
      expect(page.url.pathname).toBe("/items/2");
    } finally {
      moving.redirectTo = null;
    }
  });

  it("reruns the open screens once when an invalidateAll navigation redirects", async () => {
    await goto("/items/1");
    await tick();
    const runs = Number(text("item")?.split(" ").at(-2));
    await goto("/redirect?to=/items/2", { invalidateAll: true });
    await tick();
    expect(titles()).toEqual(["Home", "Item 1", "Item 2"]);
    expect(items()).toEqual([
      `Item 1 loaded ${runs + 1} times`,
      `Item 2 loaded ${runs + 2} times`,
    ]);
  });

  it("replaces the refreshed screen in place when its load redirects", async () => {
    await goto("/moving");
    await goto("/items/1");
    await tick();
    expect(titles()).toEqual(["Home", "Moving", "Item 1"]);
    moving.redirectTo = "/items/2";
    try {
      await invalidate("app:moving");
      await tick();
      expect(titles()).toEqual(["Home", "Item 2", "Item 1"]);
      expect(page.url.pathname).toBe("/items/1");
    } finally {
      moving.redirectTo = null;
    }
  });

  it("keeps goto and redirect targets on the app's origin", async () => {
    await goto("/x/..//example.com/items/2");
    expect(page.url.href).toBe("http://localhost/example.com/items/2");
    await goto("/moving");
    try {
      moving.redirectTo = "/x/..//example.com/items/2";
      await goto("/moving");
      expect(page.url.href).toBe("http://localhost/example.com/items/2");
      moving.redirectTo = "//example.com/items/2";
      await goto("/moving");
      expect(page.url.href).toBe("http://localhost/items/2");
      moving.redirectTo = String.raw`/\example.com/items/1`;
      await goto("/moving");
      expect(page.url.href).toBe("http://localhost/items/1");
    } finally {
      moving.redirectTo = null;
    }
  });

  it("shows a spinner in the navigation bar while a slow load runs", async () => {
    vi.useFakeTimers();
    moving.delays = [500];
    const going = goto("/moving");
    await advance(249);
    expect(navigating.to?.url.pathname).toBe("/moving");
    expect(find("progress")).toBeUndefined();
    await advance(1);
    expect(spinning()).toEqual(["Home"]);
    await advance(250);
    await going;
    vi.useRealTimers();
    await tick();
    expect(titles()).toEqual(["Home", "Moving"]);
    expect(find("progress")).toBeUndefined();
  });

  it("shows the spinner in an open sheet", async () => {
    await goto("/about");
    await tick();
    vi.useFakeTimers();
    moving.delays = [500];
    const going = goto("/moving");
    await advance(250);
    expect(spinning()).toEqual(["About"]);
    await advance(250);
    await going;
    vi.useRealTimers();
    await tick();
    expect(find("progress")).toBeUndefined();
  });

  it("finishes a slow navigation when a later one is canceled", async () => {
    moving.delays = [300];
    const going = goto("/moving");
    hooks.before.add(cancel);
    try {
      await goto("/items/1");
    } finally {
      hooks.before.delete(cancel);
    }
    await going;
    await tick();
    expect(titles()).toEqual(["Home", "Moving"]);
    expect(navigating.to).toBeNull();
  });

  it("drops a slow push when the user goes back while it loads", async () => {
    await goto("/items/1");
    await tick();
    vi.useFakeTimers();
    moving.delays = [300];
    const going = goto("/moving");
    await advance(50);
    back();
    await advance(250);
    await going;
    vi.useRealTimers();
    await tick();
    expect(titles()).toEqual(["Home"]);
    expect(navigating.to).toBeNull();
  });

  it("stops navigating when the redirect target is canceled", async () => {
    hooks.before.add(stay);
    try {
      await goto("/redirect");
      await tick();
      expect(navigating.to).toBeNull();
    } finally {
      hooks.before.delete(stay);
    }
  });

  it("unmounts cleanly", () => {
    unmount?.();
    unmount = undefined;
  });
});

describe("router with the fade transition", () => {
  let unmount: (() => void) | undefined;

  beforeAll(async () => {
    reset();
    unmount = mountComponent(Router, {
      transition: "fade",
      animation: { type: "easeInOut", duration: 250 },
    });
    await tick();
  });

  it("renders only the top screen, without a native stack", async () => {
    expect(find("sn-stack")).toBeUndefined();
    expect(text("home")).toBe("Home");
    await goto("/items/2");
    await tick();
    expect(find("sn-stack")).toBeUndefined();
    expect(text("home")).toBeUndefined();
    expect(text("item")).toMatch(/^Item 2 loaded/);
    const layer = findAll("div").find(
      (node) => node.attributes.get("transition") === "opacity",
    );
    expect(layer?.attributes.get("transition")).toBe("opacity");
    back();
    await tick();
    expect(text("home")).toBe("Home");
  });

  it("shows a spinner over the screen while a slow load runs", async () => {
    vi.useFakeTimers();
    moving.delays = [500];
    const going = goto("/moving");
    await advance(250);
    expect(find("progress")).toBeDefined();
    await advance(250);
    await going;
    vi.useRealTimers();
    await tick();
    expect(find("progress")).toBeUndefined();
    back();
    await tick();
    unmount?.();
    unmount = undefined;
  });
});

describe("router without progress", () => {
  it("leaves the screen as it is while a slow load runs", async () => {
    reset();
    const unmount = mountComponent(Router, { progress: false });
    await tick();
    vi.useFakeTimers();
    moving.delays = [500];
    const going = goto("/moving");
    await advance(499);
    expect(find("progress")).toBeUndefined();
    await advance(1);
    await going;
    vi.useRealTimers();
    await tick();
    back();
    await tick();
    unmount();
  });
});
