import type { ViteDevServer } from "vite";
import { Buffer } from "node:buffer";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { createServer } from "vite";
import { tools } from "../src/devtools/mcp.ts";
import { discover } from "../src/devtools/session.ts";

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
    const response = await fetch(`${await discover(root)}/devtools`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ op: { op: "environment" } }),
      signal: AbortSignal.timeout(2000),
    });
    const reply: unknown = await response.json();
    return (
      typeof reply === "object" &&
      reply != null &&
      "ok" in reply &&
      reply.ok === true
    );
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

async function main(): Promise<void> {
  const udid = process.env.SIMULATOR_UDID;
  if (udid == null || udid === "")
    throw new Error("Set SIMULATOR_UDID to a simulator booted for this run.");
  mkdirSync(artifacts, { recursive: true });
  if (!existsSync(project)) run("nr", ["ios:project"]);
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
      await scenario(artifacts, udid);
    } catch (error: unknown) {
      const tree = await tools(root)
        .find((tool) => tool.name === "tree")
        ?.run({});
      writeFileSync(
        path.join(artifacts, "failure-tree.json"),
        JSON.stringify(tree?.structuredContent ?? null, null, 2),
      );
      throw error;
    }
  } finally {
    await server?.close();
  }
}

async function scenario(directory: string, udid: string): Promise<void> {
  const byName = new Map(tools(root).map((tool) => [tool.name, tool]));
  const call = async (name: string, args: Record<string, unknown>) => {
    const tool = byName.get(name);
    if (tool == null) throw new Error(`There's no tool named ${name}.`);
    return tool.run(args);
  };
  const recording = path.join(directory, "session.ndjson");
  await call("clock", { action: "pause" });
  await call("record_start", { file: recording });
  const ready = await call("verify", {
    steps: [
      {
        name: "the to-do field is on screen",
        op: { op: "find", selector: { testid: "new-todo" }, timeoutMs: 20_000 },
        expect: [{ path: "matches.0.id", exists: true }],
      },
      {
        name: "the Add button is on screen",
        op: { op: "find", selector: { label: "Add" }, timeoutMs: 5000 },
        expect: [{ path: "matches.0.id", exists: true }],
      },
    ],
  });
  writeFileSync(
    path.join(directory, "verify-ready.json"),
    JSON.stringify(ready.structuredContent, null, 2),
  );
  if (ready.isError === true)
    throw new Error("The to-do screen didn't show its field and Add button.");
  const typed = await call("type_text", {
    target: { testid: "new-todo" },
    text: "Buy milk",
  });
  if (typed.isError === true)
    throw new Error("Typing into the to-do field failed.");
  const tapped = await call("tap", { target: { label: "Add" } });
  if (tapped.isError === true) throw new Error("Tapping Add failed.");
  await call("clock", { action: "step", ms: 500 });
  const added = await call("verify", {
    steps: [
      {
        name: "the new to-do is listed",
        op: { op: "find", selector: { text: "Buy milk" }, timeoutMs: 5000 },
        expect: [{ path: "matches.0.text", equals: "Buy milk" }],
      },
    ],
  });
  writeFileSync(
    path.join(directory, "verify-added.json"),
    JSON.stringify(added.structuredContent, null, 2),
  );
  if (added.isError === true)
    throw new Error("The new to-do didn't appear after Add.");
  const layout = await call("layout", { target: { label: "Add" } });
  writeFileSync(
    path.join(directory, "layout.json"),
    JSON.stringify(layout.structuredContent, null, 2),
  );
  const shot = await call("screenshot", {});
  const image = shot.content.find((part) => part.type === "image");
  if (shot.isError === true || image?.type !== "image")
    throw new Error("The screenshot failed.");
  writeFileSync(
    path.join(directory, "after-add.png"),
    Buffer.from(image.data, "base64"),
  );
  await call("record_stop", {});
  await freshLaunch(udid);
  const replayed = await call("replay", { file: recording });
  writeFileSync(
    path.join(directory, "replay.json"),
    JSON.stringify(replayed.structuredContent, null, 2),
  );
  if (replayed.isError === true)
    throw new Error("The replay differs from the recording.");
}

try {
  await main();
} catch (error: unknown) {
  console.warn(error);
  process.exitCode = 1;
}
