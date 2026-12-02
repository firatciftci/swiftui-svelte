import { describe, expect, it } from "vitest";
import {
  clockStatus,
  installClock,
  pauseClock,
  resumeClock,
  setClock,
  stepClock,
} from "@sveltenative/swiftui/devtools/clock";

installClock();

describe("the devtools clock", () => {
  it("fires timers only when stepped while paused", () => {
    pauseClock();
    const fired: Array<string> = [];
    setTimeout(() => {
      fired.push("late");
    }, 500);
    setTimeout(() => {
      fired.push("early");
    }, 100);
    stepClock(99);
    expect(fired).toEqual([]);
    stepClock(1);
    expect(fired).toEqual(["early"]);
    stepClock(400);
    expect(fired).toEqual(["early", "late"]);
    resumeClock();
  });

  it("freezes Date.now and performance.now while paused", () => {
    pauseClock();
    const before = Date.now();
    const perf = performance.now();
    stepClock(250);
    expect(Date.now() - before).toBe(250);
    expect(performance.now() - perf).toBe(250);
    expect(Date.now()).toBe(Date.now());
    resumeClock();
  });

  it("runs animation frames on the stepped clock", () => {
    pauseClock();
    const stamps: Array<number> = [];
    requestAnimationFrame((time) => {
      stamps.push(time);
    });
    stepClock(10);
    expect(stamps).toEqual([]);
    stepClock(10);
    expect(stamps).toHaveLength(1);
    resumeClock();
  });

  it("repeats intervals each step and stops when cleared", () => {
    pauseClock();
    let count = 0;
    const id = setInterval(() => {
      count += 1;
    }, 100);
    stepClock(350);
    expect(count).toBe(3);
    clearInterval(id);
    stepClock(1000);
    expect(count).toBe(3);
    resumeClock();
  });

  it("cancels a paused timer", () => {
    pauseClock();
    let isFired = false;
    const id = setTimeout(() => {
      isFired = true;
    }, 50);
    clearTimeout(id);
    stepClock(100);
    expect(isFired).toBe(false);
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
