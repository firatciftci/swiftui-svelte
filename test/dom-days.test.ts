import { describe, expect, it } from "vitest";
import {
  addMonths,
  boundOf,
  clampDay,
  dayString,
  monthGrid,
  parseDay,
} from "../src/dom/days.ts";

describe("web date picker days", () => {
  it("reads only real YYYY-MM-DD days", () => {
    expect(parseDay("2024-02-29")).toEqual({ year: 2024, month: 2, day: 29 });
    for (const text of [
      "2026-02-30",
      "2026-02-29",
      "2026-13-01",
      "2026-00-10",
      "2026-2-03",
      "x",
      "",
      " 2026-02-03",
      "2026-02-03T00:00:00Z",
    ])
      expect(parseDay(text), text).toBeNull();
    for (const value of [20_260_203, null, undefined, ["2026-02-03"], {}])
      expect(parseDay(value)).toBeNull();
  });

  it("reads bounds as days, instants, or dates", () => {
    expect(boundOf("2026-03-05")).toEqual({ year: 2026, month: 3, day: 5 });
    expect(boundOf(new Date(2026, 2, 8, 23, 59))).toEqual({
      year: 2026,
      month: 3,
      day: 8,
    });
    expect(boundOf("2026-03-14T23:30:00Z")).toEqual(
      boundOf(new Date("2026-03-14T23:30:00Z")),
    );
    for (const value of ["March 5", "2026-03-05T10:00", new Date(NaN), 5])
      expect(boundOf(value)).toBeNull();
  });

  it("keeps the day of the month inside shorter months", () => {
    const end = { year: 2026, month: 1, day: 31 };
    expect(dayString(addMonths(end, 1))).toBe("2026-02-28");
    expect(dayString(addMonths(end, -1))).toBe("2025-12-31");
    expect(dayString(addMonths({ year: 2024, month: 2, day: 29 }, 12))).toBe(
      "2025-02-28",
    );
  });

  it("clamps to the lower bound when max comes before min", () => {
    const lower = { year: 2026, month: 3, day: 10 };
    const upper = { year: 2026, month: 3, day: 5 };
    expect(clampDay({ year: 2026, month: 3, day: 20 }, lower, upper)).toEqual(
      lower,
    );
  });

  it("lays every month out in six weeks", () => {
    const weeks = monthGrid(2026, 3, 1);
    expect(weeks).toHaveLength(6);
    expect(weeks[0]?.map((day) => day?.day ?? null)).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
      1,
    ]);
  });
});
