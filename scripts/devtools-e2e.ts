import type { ViteDevServer } from "vite";
import { Buffer } from "node:buffer";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { createServer } from "vite";
import type { Tool, ToolResult } from "../src/mcp.ts";
import { createSession } from "../src/devtools/session.ts";
import { devtoolsTools } from "../src/devtools/tools.ts";

const root = path.resolve(import.meta.dirname, "..");
const hostRoot = path.join(root, "example/ios");
const project = path.join(hostRoot, "SvelteHost.xcodeproj");
const derived = path.join(root, "build/devtools-e2e");
const artifacts = path.join(derived, "artifacts");
const app = path.join(
  derived,
  "Build/Products/Debug-iphonesimulator/SvelteHost.app",
);
const bundleFile = path.join(hostRoot, "SvelteHost/Resources/app.js");

function run(command: string, args: Array<string>): string {
  return execFileSync(command, args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

async function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function isReachable(): Promise<boolean> {
  try {
    const reply = await createSession(root).run({ op: "environment" });
    return reply.ok;
  } catch {
    return false;
  }
}

async function waitFor(
  isMet: () => Promise<boolean>,
  message: string,
): Promise<void> {
  for (let waited = 0; waited < 120_000; waited += 1000) {
    if (await isMet()) return;
    await sleep(1000);
  }
  throw new Error(message);
}

async function startDevServer(): Promise<ViteDevServer | null> {
  if (await isReachable()) return null;
  const server = await createServer({
    configFile: path.join(root, "vite.config.ts"),
    root,
    server: { host: true },
  });
  await server.listen();
  await waitFor(
    async () => existsSync(bundleFile),
    "The dev server didn't write the example's bundle.",
  );
  return server;
}

async function freshLaunch(udid: string): Promise<void> {
  const bundle = run("plutil", [
    "-extract",
    "CFBundleIdentifier",
    "raw",
    "-o",
    "-",
    path.join(app, "Info.plist"),
  ]).trim();
  spawnSync("xcrun", ["simctl", "terminate", udid, bundle], {
    stdio: "ignore",
  });
  spawnSync("xcrun", ["simctl", "uninstall", udid, bundle], {
    stdio: "ignore",
  });
  run("xcrun", ["simctl", "install", udid, app]);
  run("xcrun", ["simctl", "launch", udid, bundle]);
  await waitFor(
    isReachable,
    "The app didn't connect to the dev server within two minutes.",
  );
}

function save(name: string, value: unknown): void {
  writeFileSync(path.join(artifacts, name), JSON.stringify(value, null, 2));
}

async function scenario(udid: string): Promise<void> {
  const byName = new Map(
    devtoolsTools(createSession(root)).map((tool): [string, Tool] => [
      tool.name,
      tool,
    ]),
  );
  const call = async (
    name: string,
    args: Record<string, unknown>,
  ): Promise<ToolResult> => {
    const tool = byName.get(name);
    if (tool == null) throw new Error(`There's no tool named ${name}.`);
    return tool.run(args);
  };
  const steps = async (
    name: string,
    list: Array<Record<string, unknown>>,
  ): Promise<void> => {
    const report = await call("run_steps", { steps: list });
    save(`${name}.json`, report.structuredContent);
    if (report.isError === true)
      throw new Error(`The ${name} steps failed. See ${name}.json.`);
  };
  const recording = path.join(artifacts, "session.ndjson");
  await call("record_start", { file: recording });
  await steps("ready", [
    {
      name: "the to-do field is on screen",
      op: { op: "find", selector: { testid: "new-todo" }, timeoutMs: 30_000 },
      expect: [{ path: "matches.0.id", exists: true }],
    },
  ]);
  await call("clock", { action: "pause" });
  await steps("add", [
    {
      name: "typing goes through the text field",
      op: { op: "type", target: { testid: "new-todo" }, text: "Buy milk" },
      expect: [{ path: "path", equals: "keyboard" }],
    },
    {
      name: "Add is activated as a control",
      op: { op: "tap", target: { label: "Add" } },
      expect: [{ path: "path", equals: "accessibility" }],
    },
    { op: { op: "clock", action: "step", ms: 500 } },
    {
      name: "the new to-do is listed",
      op: {
        op: "find",
        selector: { text: "Buy milk", index: 0 },
        timeoutMs: 5000,
      },
      expect: [{ path: "matches.0.text", equals: " Buy milk" }],
    },
    {
      name: "the to-do's toggle is a native control",
      op: { op: "tap", target: { text: "Buy milk", index: 0 } },
      expect: [{ path: "path", equals: "accessibility" }],
    },
    { op: { op: "clock", action: "step", ms: 500 } },
  ]);
  await steps("clear", [
    {
      name: "Clear done opens the alert",
      op: { op: "tap", target: { label: "Clear done" } },
      expect: [{ path: "path", equals: "accessibility" }],
    },
    { op: { op: "clock", action: "step", ms: 500 } },
    {
      name: "the alert covers Add",
      op: { op: "tap", target: { label: "Add" } },
      expectError: "covered",
    },
    {
      name: "the alert's button is reached by its label",
      op: { op: "tap", target: { label: "Clear" } },
      expect: [{ path: "path", equals: "accessibility" }],
    },
    { op: { op: "clock", action: "step", ms: 500 } },
    {
      name: "the finished to-dos are gone",
      op: { op: "find", selector: { text: "Buy milk" } },
      expect: [{ path: "matches.0", exists: false }],
    },
  ]);
  await steps("appearance", [
    {
      name: "the app sees dark mode",
      op: { op: "prefer", appearance: "dark", textSize: "accessibility3" },
      expect: [
        { path: "colorScheme", equals: "dark" },
        { path: "dynamicTypeSize", equals: "accessibility3" },
      ],
    },
  ]);
  const shot = await call("screenshot", {});
  const image = shot.content.find((part) => part.type === "image");
  if (shot.isError === true || image?.type !== "image")
    throw new Error("The screenshot failed.");
  writeFileSync(
    path.join(artifacts, "dark.png"),
    Buffer.from(image.data, "base64"),
  );
  await steps("system", [
    {
      op: { op: "prefer", appearance: "system", textSize: "system" },
      expect: [{ path: "colorScheme", equals: "light" }],
    },
  ]);
  const layout = await call("layout", { target: { label: "Add" } });
  save("layout.json", layout.structuredContent);
  await call("record_stop", {});
  await freshLaunch(udid);
  const replayed = await call("replay", { file: recording });
  save("replay.json", replayed.structuredContent);
  const mismatches = (
    replayed.structuredContent as { mismatches?: Array<unknown> }
  ).mismatches;
  if (replayed.isError === true || (mismatches?.length ?? 1) > 0)
    throw new Error("The replay differs from the recording.");
}

async function main(): Promise<void> {
  const udid = process.env.SIMULATOR_UDID;
  if (udid == null || udid === "")
    throw new Error("Set SIMULATOR_UDID to a simulator booted for this run.");
  rmSync(artifacts, { recursive: true, force: true });
  mkdirSync(artifacts, { recursive: true });
  run("xcodegen", ["generate", "--spec", "example/ios/project.yml"]);
  const server = await startDevServer();
  try {
    run("xcodebuild", [
      "build",
      "-project",
      project,
      "-scheme",
      "SvelteHost",
      "-configuration",
      "Debug",
      "-destination",
      `id=${udid}`,
      "-derivedDataPath",
      derived,
      "-quiet",
      "CODE_SIGNING_ALLOWED=NO",
    ]);
    await freshLaunch(udid);
    try {
      await scenario(udid);
    } catch (error: unknown) {
      const tree = await createSession(root).run({ op: "tree" });
      save("failure-tree.json", tree);
      save("failure-logs.json", await createSession(root).run({ op: "logs" }));
      throw error;
    }
  } finally {
    await server?.close();
  }
}

try {
  await main();
} catch (error: unknown) {
  console.warn(error);
  process.exitCode = 1;
}
