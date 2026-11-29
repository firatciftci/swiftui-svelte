import { describe, expect, it } from "vitest";
import { taps } from "./taps";

describe("taps", () => {
  it("counts one tap and many taps", () => {
    expect(taps(0)).toBe("Tapped 0 times");
    expect(taps(1)).toBe("Tapped 1 time");
    expect(taps(2)).toBe("Tapped 2 times");
  });
});
