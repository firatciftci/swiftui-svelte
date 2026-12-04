import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { summarize } from "../bench/scripts/ios-test-results.ts";

const script = path.resolve(
  import.meta.dirname,
  "../bench/scripts/ios-test-results.ts",
);
const fixture = (name: string) =>
  path.resolve(import.meta.dirname, "fixtures/ios-test", `${name}.json`);
const read = (name: string) =>
  JSON.parse(readFileSync(fixture(name), "utf8")) as Parameters<
    typeof summarize
  >[0];

describe("ios-test result parsing", () => {
  it("counts a passing run", () => {
    expect(summarize(read("passed"))).toEqual({ total: 6, failed: [] });
  });

  it("names the failing test", () => {
    expect(summarize(read("failed"))).toEqual({
      total: 6,
      failed: ["FormsAcceptanceTests/testForms6ShowsTheDefaults()"],
    });
  });

  it("finds no tests in an empty run", () => {
    expect(summarize(read("empty")).total).toBe(0);
  });

  it("exits 0 for a passing run", () => {
    expect(
      execFileSync("node", [script, fixture("passed")], { encoding: "utf8" }),
    ).toContain("6 UI tests passed");
  });

  it("exits nonzero and prints the failing test", () => {
    const run = spawnSync("node", [script, fixture("failed")], {
      encoding: "utf8",
    });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("testForms6ShowsTheDefaults");
  });

  it("exits nonzero when no tests ran", () => {
    const run = spawnSync("node", [script, fixture("empty")], {
      encoding: "utf8",
    });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("No UI tests ran");
  });
});
