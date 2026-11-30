import { render } from "@sveltenative/swiftui/testing";
import { expect, it } from "vitest";
import App from "./App.svelte";

it("counts taps", async () => {
  const screen = await render(App);
  expect(screen.getByText("Tapped 0 times")).toBeDefined();
  await screen.tap(screen.getByText("Tap me"));
  expect(screen.getByText("Tapped 1 time")).toBeDefined();
});
