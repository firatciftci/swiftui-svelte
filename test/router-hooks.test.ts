import { flushSync } from "svelte";
import { expect, it, vi } from "vitest";
import type { HandleClientError } from "@sveltenative/swiftui/kit";
import { Router } from "@sveltenative/swiftui/kit";
import { goto } from "@sveltenative/swiftui/kit/navigation";
import { page } from "@sveltenative/swiftui/kit/state";
import { byTestId, findAll, mountComponent, reset } from "./bridge.ts";

const started = Promise.withResolvers<void>();
const calls: Array<Parameters<HandleClientError>[0]> = [];

vi.mock("virtual:sveltenative/routes", async () => {
  const { parseSegments } = await import("../src/kit/match.ts");
  const home = await import("./router/src/routes/+page.svelte");
  const broken = await import("./router/src/routes/broken/+page.svelte");
  const brokenLoad = await import("./router/src/routes/broken/+page.ts");
  const error = await import("./router/src/routes/+error.svelte");
  return {
    root: { id: "/", error: error.default },
    routes: [
      {
        id: "/",
        segments: parseSegments("/"),
        levels: [],
        page: { component: home.default, presentation: "page" },
      },
      {
        id: "/broken",
        segments: parseSegments("/broken"),
        levels: [],
        page: {
          component: broken.default,
          load: brokenLoad.load,
          presentation: "page",
        },
      },
    ],
    matchers: {},
    hooks: {
      init: async () => started.promise,
      handleError: (input: Parameters<HandleClientError>[0]) => {
        calls.push(input);
        return { message: `Handled ${input.message}`, code: input.status };
      },
    },
  };
});

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  flushSync();
}

function titles(): Array<unknown> {
  return findAll("sn-screen").map((screen) => screen.attributes.get("title"));
}

it("waits for init before it loads the first screen", async () => {
  reset();
  mountComponent(Router);
  await tick();
  await tick();
  expect(titles()).toEqual([]);
  started.resolve();
  await tick();
  await tick();
  expect(titles()).toEqual(["Home"]);
});

it("shows the error that handleError returns for an unexpected error", async () => {
  await goto("/broken");
  await tick();
  expect(byTestId("root-error")?.children[0]?.text).toBe(
    "500 Handled Internal Error",
  );
  expect(page.error).toEqual({ message: "Handled Internal Error", code: 500 });
  expect(calls.at(-1)?.error).toEqual(new Error("Broken on purpose"));
  expect(calls.at(-1)?.event.route.id).toBe("/broken");
  expect(calls.at(-1)?.event.url.pathname).toBe("/broken");
});

it("passes a missing route to handleError as a 404", async () => {
  await goto("/nope");
  await tick();
  expect(page.error).toEqual({ message: "Handled Not Found", code: 404 });
  expect(calls.at(-1)?.status).toBe(404);
  expect(calls.at(-1)?.event.route.id).toBeNull();
});
