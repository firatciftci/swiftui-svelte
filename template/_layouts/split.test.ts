import { render } from "@sveltenative/swiftui/testing";
import { expect, it } from "vitest";
import App from "./App.svelte";

it("opens the counter and counts taps", async () => {
  const screen = await render(App);
  await screen.dispatch(
    screen.getByTestId("sidebar"),
    "selectionchange",
    "counter",
  );
  await screen.tap(screen.getByText("Tap me"));
  expect(screen.getByText("Tapped 1 time")).toBeDefined();
});
