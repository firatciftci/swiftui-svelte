import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EventShim } from "@sveltenative/swiftui/web/events";
import {
  byTestId,
  dispatch,
  invocations,
  mountComponent,
  reset,
  settle,
} from "./bridge.ts";
import LongPress from "./components/LongPress.svelte";

let unmount: (() => void) | undefined;

function label(): unknown {
  return byTestId("card")?.children[0]?.text;
}

async function touch(phase: string, x = 4, testId = "card"): Promise<void> {
  dispatch(byTestId(testId), "pointer", { phase, location: { x, y: 2 } });
  flushSync();
  await settle();
}

async function wait(milliseconds: number): Promise<void> {
  vi.advanceTimersByTime(milliseconds);
  flushSync();
  await settle();
}

function isClickSwallowed(): boolean {
  return !dispatchEvent(new EventShim("click", { cancelable: true }));
}

function captures(): Array<string> {
  return invocations
    .filter(({ method }) => method === "setPointerCapture")
    .map(({ method }) => method);
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  reset();
  unmount = mountComponent(LongPress);
  flushSync();
  await settle();
});

afterEach(() => {
  unmount?.();
  unmount = undefined;
  vi.useRealTimers();
});

describe("longpress", () => {
  it("follows the pointer instead of a native long press", () => {
    expect(byTestId("card")?.attributes.get("listens")).toEqual([
      "hover",
      "pointer",
    ]);
  });

  it("runs once the finger stays down for the duration and captures the pointer", async () => {
    await touch("down");
    await touch("move", 9);
    await wait(299);
    expect(label()).toBe("Presses 0 at 0");
    await wait(1);
    expect(label()).toBe("Presses 1 at 9");
    expect(captures()).toEqual(["setPointerCapture"]);
    await touch("up", 9);
    await wait(500);
    expect(label()).toBe("Presses 1 at 9");
  });

  it("keeps a touch press when a pointer stops hovering the element", async () => {
    await touch("down");
    dispatch(byTestId("card"), "hover", { phase: "exit" });
    await wait(300);
    expect(label()).toBe("Presses 1 at 4");
  });

  it("gives up when the finger moves away, lifts, or a scroll view takes the touch", async () => {
    await touch("down");
    await touch("move", 20);
    await wait(400);
    await touch("up", 20);
    await touch("down");
    await wait(100);
    await touch("up");
    await wait(400);
    await touch("down");
    await touch("cancel");
    await wait(400);
    expect(label()).toBe("Presses 0 at 0");
    expect(captures()).toEqual([]);
  });

  it("swallows the click after each of two simultaneous long presses", async () => {
    await touch("down");
    await touch("down", 4, "other");
    await wait(300);
    await touch("up");
    expect(isClickSwallowed()).toBe(true);
    await wait(0);
    await touch("up", 4, "other");
    expect(isClickSwallowed()).toBe(true);
    await wait(0);
    expect(isClickSwallowed()).toBe(false);
  });

  it("keeps a held press's click swallow when another press starts", async () => {
    await touch("down");
    await wait(300);
    await touch("down", 4, "other");
    await touch("up");
    expect(isClickSwallowed()).toBe(true);
    await touch("up", 4, "other");
    await wait(0);
    expect(isClickSwallowed()).toBe(false);
  });
});
