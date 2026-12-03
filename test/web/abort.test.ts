import { expect, it } from "vitest";
import {
  AbortControllerShim,
  AbortSignalShim,
} from "@sveltenative/swiftui/web/abort";

declare const gc: () => void;

async function collect(): Promise<void> {
  for (let round = 0; round < 6; round++) {
    gc();
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

type Setup = (signal: AbortSignalShim, record: () => void) => void;

function ignore(): void {}

function setHandler(
  signal: AbortSignalShim,
  handler: (() => void) | null,
): void {
  Reflect.set(signal, "onabort", handler);
}

function listen(
  source: AbortSignalShim,
  setup: Setup,
  record: () => void,
): void {
  setup(AbortSignalShim.any([source]), record);
}

function weakly(
  source: AbortSignalShim,
  setup: Setup,
): WeakRef<AbortSignalShim> {
  const signal = AbortSignalShim.any([source]);
  setup(signal, ignore);
  return new WeakRef(signal);
}

function listenToTimeout(record: () => void): void {
  AbortSignalShim.any([AbortSignalShim.timeout(50)]).addEventListener(
    "abort",
    record,
  );
}

const listened: Array<[string, Setup]> = [
  ["add", (s, r) => s.addEventListener("abort", r)],
  [
    "add, remove, add",
    (s, r) => {
      s.addEventListener("abort", ignore);
      s.removeEventListener("abort", ignore);
      s.addEventListener("abort", r);
    },
  ],
  [
    "onabort, null, onabort",
    (s, r) => {
      setHandler(s, ignore);
      setHandler(s, null);
      setHandler(s, r);
    },
  ],
  [
    "listener and onabort, remove listener",
    (s, r) => {
      s.addEventListener("abort", ignore);
      setHandler(s, r);
      s.removeEventListener("abort", ignore);
    },
  ],
  [
    "capture and bubble, remove capture",
    (s, r) => {
      s.addEventListener("abort", r);
      s.addEventListener("abort", r, { capture: true });
      s.removeEventListener("abort", r, { capture: true });
    },
  ],
  [
    "remove with wrong capture",
    (s, r) => {
      s.addEventListener("abort", r);
      s.removeEventListener("abort", r, { capture: true });
    },
  ],
  ["once", (s, r) => s.addEventListener("abort", r, { once: true })],
  [
    "signal option still live",
    (s, r) => {
      const keep = new AbortController();
      s.addEventListener("abort", r, { signal: keep.signal });
    },
  ],
  [
    "listener on a dependent of a dependent",
    (s, r) => {
      AbortSignalShim.any([s]).addEventListener("abort", r);
    },
  ],
];

for (const [label, setup] of listened)
  it(`aborts an AbortSignal.any() signal that only a listener keeps: ${label}`, async () => {
    const controller = new AbortControllerShim();
    let fired = 0;
    listen(controller.signal, setup, () => fired++);
    await collect();
    controller.abort();
    expect(fired).toBe(1);
  });

it("aborts an AbortSignal.any() signal of a timeout that only a listener keeps", async () => {
  let fired = 0;
  listenToTimeout(() => fired++);
  await collect();
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(fired).toBe(1);
});

const released: Array<[string, Setup]> = [
  [
    "removed",
    (s, r) => {
      s.addEventListener("abort", r);
      s.removeEventListener("abort", r);
    },
  ],
  [
    "onabort null",
    (s, r) => {
      setHandler(s, r);
      setHandler(s, null);
    },
  ],
  [
    "signal option aborted",
    (s, r) => {
      const stop = new AbortController();
      s.addEventListener("abort", r, { signal: stop.signal });
      stop.abort();
    },
  ],
];

for (const [label, setup] of released)
  it(`lets an AbortSignal.any() signal go once nothing listens: ${label}`, async () => {
    const controller = new AbortControllerShim();
    const ref = weakly(controller.signal, setup);
    await collect();
    expect(ref.deref()).toBeUndefined();
    controller.abort();
  });
