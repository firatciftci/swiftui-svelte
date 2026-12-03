import { describe, expect, it } from "vitest";
import { cleanup, render } from "@sveltenative/swiftui/testing";
import Taps from "./components/Taps.svelte";

describe("render", () => {
  it("finds elements by their text and testid", async () => {
    const screen = await render(Taps, { label: "Count" });
    expect(screen.getByText("Count: 0").name).toBe("txt");
    expect(screen.getByTestId("title")).toBe(screen.getByText(/^Count/));
    expect(screen.queryByText("Missing")).toBeUndefined();
    expect(screen.getAllByText("Same")).toHaveLength(2);
    expect(screen.getAllByName("txt")).toHaveLength(6);
    expect(() => screen.getByText("Missing")).toThrow(
      /^Found no element with the text "Missing"\.\n\n#fragment\n {2}<vstack>/,
    );
    expect(() => screen.getByText("Same")).toThrow(
      /^Found 2 elements with the text "Same"\. Use a getAll query/,
    );
  });

  it("taps the button around a text, and elements with ontap", async () => {
    const screen = await render(Taps);
    await screen.tap(screen.getByText("Add"));
    await screen.tap(screen.getByText("Add"));
    expect(screen.getByTestId("title").children[0]?.text).toBe("Taps: 2");
    await screen.tap(screen.getByTestId("area"));
    expect(screen.queryByText("Tapped 1")).toBeDefined();
  });

  it("dispatches events, and won't tap an element with nothing to tap", async () => {
    const screen = await render(Taps);
    await screen.dispatch(screen.getByTestId("name"), "input", "Ada");
    expect(screen.queryByText("Hello, Ada")).toBeDefined();
    await expect(screen.tap(screen.getByTestId("title"))).rejects.toThrow(
      "tap() needs a button or an element with ontap, but <txt> isn't inside one.",
    );
  });

  it("unmounts each screen, and cleans up every screen", async () => {
    const first = await render(Taps);
    const second = await render(Taps);
    first.unmount();
    expect(() => first.root).toThrow("The component isn't mounted.");
    expect(second.serialize()).toContain("<vstack>");
    cleanup();
    expect(() => second.root).toThrow("The component isn't mounted.");
  });
});
