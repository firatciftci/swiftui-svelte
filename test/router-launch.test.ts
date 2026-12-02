import { flushSync } from "svelte";
import { expect, it } from "vitest";
import { findAll, mountComponent, reset } from "./bridge.ts";

localStorage.setItem(
  "sveltenative.restorable.sveltenative.routes",
  JSON.stringify({
    tab: 0,
    stacks: [
      [
        { path: "/items/1", state: {} },
        { path: "/items/3", state: {} },
      ],
    ],
  }),
);
const { Router } = await import("@sveltenative/swiftui/kit");
const { back } = await import("@sveltenative/swiftui/kit/navigation");

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  flushSync();
}

function titles(): Array<unknown> {
  return findAll("sn-screen").map((screen) => screen.attributes.get("title"));
}

it("opens a cold-start link on top of the root instead of the restored screens", async () => {
  reset();
  globalThis.__svelteAppEvent("openurl", "myapp://items/2");
  const unmount = mountComponent(Router);
  for (let attempt = 0; attempt < 20 && titles().length < 2; attempt += 1) {
    await tick();
  }
  expect(titles()).toEqual(["Home", "Item 2"]);
  back();
  await tick();
  expect(titles()).toEqual(["Home"]);
  unmount();
});
