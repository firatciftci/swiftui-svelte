import { describe, expect, it, vi } from "vitest";
import { formatTime, intervalOf, startTicks, tickOf } from "../src/dom/time.ts";

describe("web timeline schedules", () => {
  it("waits out a periodic schedule longer than a timer can hold", () => {
    vi.useFakeTimers();
    try {
      const updates: Array<Date> = [];
      const stop = startTicks(3650 * 86_400, (date) => {
        updates.push(date);
      });
      vi.advanceTimersByTime(60_000);
      stop();
      expect(updates).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("reads the schedule as native does", () => {
    expect(intervalOf(undefined)).toBe(1);
    expect(intervalOf("everysecond")).toBe(1);
    expect(intervalOf("everyminute")).toBe(60);
    expect(intervalOf("animation")).toBeNull();
    expect(intervalOf({ periodic: 2.5 })).toBe(2.5);
    for (const periodic of [0, -3, NaN, Infinity, "5", null])
      expect(intervalOf({ periodic }), String(periodic)).toBe(1);
    expect(intervalOf("hourly")).toBe(1);
  });

  it("lands ticks on whole intervals since 2001 like Foundation", () => {
    const now = Date.parse("2026-03-10T12:34:56.789Z");
    expect(new Date(tickOf(now, 1)).toISOString()).toBe(
      "2026-03-10T12:34:56.000Z",
    );
    expect(new Date(tickOf(now, 60)).toISOString()).toBe(
      "2026-03-10T12:34:00.000Z",
    );
    expect(new Date(tickOf(now, 7)).toISOString()).toBe(
      new Date(
        Date.UTC(2001, 0, 1) +
          Math.floor((now - Date.UTC(2001, 0, 1)) / 7000) * 7000,
      ).toISOString(),
    );
  });

  it("formats with the default styles when the options aren't known", () => {
    const date = new Date(2026, 2, 10, 9, 5, 7);
    const plain = formatTime(date, date, {});
    expect(formatTime(date, date, { date: "bogus", time: "toString" })).toBe(
      plain,
    );
    expect(formatTime(date, date, { date: "omitted", time: "omitted" })).toBe(
      "",
    );
  });

  it("counts timers and offsets from now", () => {
    const now = new Date(Date.UTC(2026, 2, 10, 12));
    const earlier = new Date(now.getTime() - 3_725_000);
    expect(formatTime(earlier, now, { style: "timer" })).toBe("1:02:05");
    expect(
      formatTime(new Date(now.getTime() - 65_000), now, { style: "timer" }),
    ).toBe("1:05");
    expect(formatTime(earlier, now, { style: "offset" }).startsWith("-")).toBe(
      true,
    );
    expect(formatTime(now, now, { style: "offset" }).startsWith("+")).toBe(
      true,
    );
  });
});
