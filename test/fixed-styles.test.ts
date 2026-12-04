import { flushSync } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import { byTestId, mountComponent, settle } from "./bridge.ts";
import Fixed from "./components/styles/Fixed.svelte";

let unmount: (() => void) | undefined;

afterEach(() => {
  unmount?.();
  unmount = undefined;
});

describe("fixed style attributes", () => {
  it("applies styles written with spaces and line breaks without the run-time mapper", async () => {
    unmount = mountComponent(Fixed, {});
    flushSync();
    await settle();
    const edges = { top: 4, leading: 4, bottom: 4, trailing: 4 };
    expect(byTestId("spaced")?.attributes.get("padding")).toEqual(edges);
    expect(byTestId("fixed")?.attributes.get("padding")).toEqual(edges);
    expect(byTestId("fixed")?.attributes.get("opacity")).toBe(0.5);
  });
});
