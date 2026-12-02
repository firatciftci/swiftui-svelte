import { flushSync } from "svelte";
import { expect, it } from "vitest";
import { findAll, mountComponent, reset } from "./bridge.ts";

localStorage.setItem(
  "sveltenative.restorable.sveltenative.routes",
  JSON.stringify({
    tab: 0,
    stacks: [
      [
        { path: "/items/1", state: { picked: 2 } },
        { path: "/items/3", state: {} },
      ],
    ],
  }),
);
const { Router } = await import("@sveltenative/swiftui/kit");
const { back } = await import("@sveltenative/swiftui/kit/navigation");
const { page } = await import("@sveltenative/swiftui/kit/state");

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  flushSync();
}

function titles(): Array<unknown> {
  return findAll("sn-screen").map((screen) => screen.attributes.get("title"));
}

it("restores the saved screens with their page.state", async () => {
  reset();
  const unmount = mountComponent(Router);
  for (let attempt = 0; attempt < 20 && titles().length < 3; attempt += 1) {
    await tick();
  }
  expect(titles()).toEqual(["Home", "Item 1", "Item 3"]);
  expect(page.state).toEqual({});
  back();
  await tick();
  expect(page.state).toEqual({ picked: 2 });
  unmount();
});
