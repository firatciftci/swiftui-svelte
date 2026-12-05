import { describe, expect, it } from "vitest";
import { parseCommand } from "../scripts/probe.ts";

describe("pnpm probe's arguments", () => {
  it("runs tests and audits pages as before", () => {
    expect(parseCommand(["TodoUITests", "ListUITests/testScrolls"])).toEqual({
      kind: "tests",
      tests: ["TodoUITests", "ListUITests/testScrolls"],
    });
    expect(parseCommand(["page", "sn-button", "--largest"])).toEqual({
      kind: "page",
      page: "sn-button",
      largest: true,
    });
    expect(parseCommand(["stop"])).toEqual({ kind: "stop" });
    expect(parseCommand([])).toEqual({ kind: "usage" });
  });

  it("reads a tool's selector, JSON arguments, and page", () => {
    expect(
      parseCommand([
        "find",
        "text=Buy milk",
        "index=0",
        '{"timeoutMs":5000}',
        "--page",
        "sn-button",
        "--largest",
      ]),
    ).toEqual({
      kind: "tool",
      tool: "find",
      args: { selector: { text: "Buy milk", index: 0 }, timeoutMs: 5000 },
      page: "sn-button",
      largest: true,
    });
    expect(parseCommand(["tree", "--page", "sn-button"])).toEqual({
      kind: "tool",
      tool: "tree",
      args: {},
      page: "sn-button",
      largest: false,
    });
    expect(parseCommand(["layout", "id=12"])).toMatchObject({
      args: { target: { id: 12 } },
    });
    expect(
      parseCommand(["prefer", '{"textSize":"accessibility5"}']),
    ).toMatchObject({ tool: "prefer", args: { textSize: "accessibility5" } });
  });

  it("writes a screenshot to its file and passes other files to the tool", () => {
    expect(
      parseCommand(["screenshot", "/tmp/shot.png", "testid=card"]),
    ).toEqual({
      kind: "tool",
      tool: "screenshot",
      args: { target: { testid: "card" } },
      file: "/tmp/shot.png",
      largest: false,
    });
    expect(parseCommand(["replay", "/tmp/run.ndjson"])).toMatchObject({
      args: { file: "/tmp/run.ndjson" },
      file: "/tmp/run.ndjson",
    });
  });

  it("rejects arguments a tool doesn't take", () => {
    expect(parseCommand(["screenshot"])).toMatchObject({
      kind: "usage",
      error: "screenshot needs a file.",
    });
    expect(parseCommand(["environment", "testid=x"])).toMatchObject({
      kind: "usage",
    });
    expect(parseCommand(["tap", "color=red"])).toMatchObject({ kind: "usage" });
    expect(parseCommand(["tap", "{nope"])).toMatchObject({ kind: "usage" });
    expect(parseCommand(["tree", "--page"])).toMatchObject({ kind: "usage" });
    expect(parseCommand(["page"])).toMatchObject({ kind: "usage" });
  });
});
