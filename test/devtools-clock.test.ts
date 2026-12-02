import { describe, expect, it } from "vitest";
import {
  clockStatus,
  pauseClock,
  resumeClock,
  setClock,
  stepClock,
} from "@sveltenative/swiftui/devtools/clock";

describe("the devtools clock", () => {
  it("leaves the timer globals alone until an agent first pauses it", () => {
    const original = setTimeout;
    expect(clockStatus().mode).toBe("real");
    expect(setTimeout).toBe(original);
    pauseClock();
    expect(setTimeout).not.toBe(original);
    resumeClock();
  });

  it("fires timers only when stepped while paused", async () => {
    pauseClock();
    const fired: Array<string> = [];
    setTimeout(() => {
      fired.push("late");
    }, 500);
    setTimeout(() => {
      fired.push("early");
    }, 100);
    expect(await stepClock(99)).toBe(0);
    expect(fired).toEqual([]);
    expect(await stepClock(1)).toBe(1);
    expect(fired).toEqual(["early"]);
    await stepClock(400);
    expect(fired).toEqual(["early", "late"]);
    resumeClock();
  });

  it("settles promises before the step and between timers", async () => {
    pauseClock();
    const order: Array<string> = [];
    queueMicrotask(() => {
      setTimeout(() => {
        order.push("scheduled from a promise");
      }, 10);
    });
    setTimeout(() => {
      order.push("first");
      queueMicrotask(() => {
        order.push("its promise");
      });
    }, 5);
    await stepClock(20);
    expect(order).toEqual(["first", "its promise", "scheduled from a promise"]);
    resumeClock();
  });

  it("stops a step that would run too many timers and says why", async () => {
    pauseClock();
    let count = 0;
    const id = setInterval(() => {
      count += 1;
    }, 1);
    await expect(stepClock(20_000)).rejects.toThrow("ran 10000 timers");
    expect(count).toBe(10_000);
    clearInterval(id);
    resumeClock();
  });

  it("clamps deeply nested timers to 4 ms, as browsers do", async () => {
    pauseClock();
    let depth = 0;
    const nest = (): void => {
      depth += 1;
      setTimeout(nest, 0);
    };
    setTimeout(nest, 0);
    await stepClock(0);
    expect(depth).toBe(5);
    await stepClock(8);
    expect(depth).toBe(7);
    resumeClock();
  });

  it("freezes Date.now and performance.now while paused", async () => {
    pauseClock();
    const before = Date.now();
    const perf = performance.now();
    await stepClock(250);
    expect(Date.now() - before).toBe(250);
    expect(performance.now() - perf).toBe(250);
    expect(new Date().toISOString()).toBe(new Date(Date.now()).toISOString());
    resumeClock();
  });

  it("runs animation frames on the stepped clock", async () => {
    pauseClock();
    const stamps: Array<number> = [];
    requestAnimationFrame((time) => {
      stamps.push(time);
    });
    await stepClock(10);
    expect(stamps).toEqual([]);
    await stepClock(10);
    expect(stamps).toHaveLength(1);
    resumeClock();
  });

  it("repeats intervals each step and stops when cleared", async () => {
    pauseClock();
    let count = 0;
    const id = setInterval(() => {
      count += 1;
    }, 100);
    await stepClock(350);
    expect(count).toBe(3);
    clearInterval(id);
    await stepClock(1000);
    expect(count).toBe(3);
    resumeClock();
  });

  it("cancels a paused timer", async () => {
    pauseClock();
    let isFired = false;
    const id = setTimeout(() => {
      isFired = true;
    }, 50);
    clearTimeout(id);
    await stepClock(100);
    expect(isFired).toBe(false);
    resumeClock();
  });

  it("keeps a pending timer's delay when the time is set", async () => {
    pauseClock();
    let isFired = false;
    setTimeout(() => {
      isFired = true;
    }, 100);
    setClock(5000);
    await stepClock(99);
    expect(isFired).toBe(false);
    await stepClock(1);
    expect(isFired).toBe(true);
    resumeClock();
  });

  it("reports the mode and sets the time", () => {
    setClock(1_000_000);
    expect(clockStatus()).toEqual({ mode: "virtual", now: 1_000_000 });
    expect(Date.now()).toBe(1_000_000);
    resumeClock();
    expect(clockStatus().mode).toBe("real");
  });

  it("returns timers to real time on resume", async () => {
    pauseClock();
    let isFired = false;
    setTimeout(() => {
      isFired = true;
    }, 5);
    resumeClock();
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(isFired).toBe(true);
  });
});
