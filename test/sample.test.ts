import { describe, expect, it } from "vitest";
import { parsePercent, sample } from "../scripts/sample.ts";

const identifiers = Array.from(
  { length: 200 },
  (_, index) => `UITests/Group${index % 7}/testCase${index}`,
);

describe("sample", () => {
  it("selects the same identifiers for the same seed and percent", () => {
    expect(sample(identifiers, 25, "vocabulary")).toEqual(
      sample([...identifiers].reverse(), 25, "vocabulary").reverse(),
    );
    expect(sample(identifiers, 25, "vocabulary")).toEqual(
      sample(identifiers, 25, "vocabulary"),
    );
  });

  it("selects roughly the requested share", () => {
    const { length } = sample(identifiers, 25, "vocabulary");
    expect(length).toBeGreaterThan(30);
    expect(length).toBeLessThan(70);
  });

  it("selects everything at 100% and nothing at 0%", () => {
    expect(sample(identifiers, 100, "any")).toEqual(identifiers);
    expect(sample(identifiers, 0, "any")).toEqual([]);
  });

  it("selects different identifiers for different seeds", () => {
    expect(sample(identifiers, 25, "one")).not.toEqual(
      sample(identifiers, 25, "two"),
    );
  });

  it("keeps the selection when an unrelated test is added", () => {
    const before = sample(identifiers, 25, "vocabulary");
    const after = sample(
      [...identifiers, "UITests/Group9/testNewlyAdded"],
      25,
      "vocabulary",
    );
    expect(
      after.filter(
        (identifier) => identifier !== "UITests/Group9/testNewlyAdded",
      ),
    ).toEqual(before);
  });

  it("grows the selection with the percent", () => {
    const small = new Set(sample(identifiers, 10, "vocabulary"));
    const large = new Set(sample(identifiers, 40, "vocabulary"));
    for (const identifier of small) expect(large.has(identifier)).toBe(true);
  });

  it("skips entries without a method", () => {
    expect(
      sample(
        [
          "UITests/UITestCase",
          "UITests/CatalogUITestCase",
          "UITests/A/testB()",
        ],
        100,
        "any",
      ),
    ).toEqual(["UITests/A/testB()"]);
  });
});

describe("parsePercent", () => {
  it("reads whole and fractional percentages", () => {
    expect(parsePercent("10%")).toBe(10);
    expect(parsePercent("0%")).toBe(0);
    expect(parsePercent("100%")).toBe(100);
    expect(parsePercent("12.5%")).toBe(12.5);
  });

  it.each(["10", "abc", "", "%", "-5%", "101%", "10 %", "1e2%"])(
    "rejects %j",
    (value) => {
      expect(() => parsePercent(value)).toThrow(/percentage from 0% to 100%/);
    },
  );
});
