import { flushSync } from "svelte";
import { expect, it } from "vitest";
import { find, findAll, mountComponent, reset } from "./bridge.ts";

localStorage.setItem(
  "sveltenative.restorable.sveltenative.routes",
  JSON.stringify({
    tab: 1,
    stacks: [
      [{ path: "/items/1", state: {} }],
      [{ path: "/items/2", state: { picked: 2 } }],
      [],
    ],
  }),
);
const { default: RouterTabs } = await import("./components/RouterTabs.svelte");
const { page } = await import("@sveltenative/swiftui/kit/state");

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  flushSync();
}

function stacks(): Array<Array<unknown>> {
  return findAll("sn-tab").map((tab) =>
    findAll("sn-screen", tab).map((screen) => screen.attributes.get("title")),
  );
}

it("restores each tab's stack and the selected tab", async () => {
  reset();
  mountComponent(RouterTabs);
  for (
    let attempt = 0;
    attempt < 30 && stacks().flat().length < 5;
    attempt += 1
  ) {
    await tick();
  }
  expect(stacks()).toEqual([["Home", "Item 1"], ["", "Item 2"], ["Item 3"]]);
  expect(find("sn-tabs")?.attributes.get("selection")).toBe(1);
  expect(page.url.pathname).toBe("/items/2");
  expect(page.state).toEqual({ picked: 2 });
});
