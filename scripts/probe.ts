import { Buffer } from "node:buffer";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import net from "node:net";
import path from "node:path";
import process from "node:process";
import type {
  Op,
  Outcome as Reply,
  ReplyEnvelope,
} from "../src/devtools/protocol.ts";
import type { Recording } from "../src/devtools/session.ts";
import { createSession } from "../src/devtools/session.ts";
import { devtoolsTools } from "../src/devtools/tools.ts";

type Outcome = {
  name: string;
  passed: boolean;
  seconds: number;
  issues: Array<string>;
};
type Server = { pid: number; port: number; swift: string; udid: string };
type ToolCommand = {
  kind: "tool";
  tool: string;
  args: Record<string, unknown>;
  file?: string;
  page?: string;
  largest: boolean;
};
type Command =
  | ToolCommand
  | { kind: "usage"; error?: string }
  | { kind: "stop" }
  | { kind: "tests"; tests: Array<string> }
  | { kind: "page"; page: string; largest: boolean };

const root = path.resolve(import.meta.dirname, "..");
const state = path.join(root, "build/probe");
const serverFile = path.join(state, "server.json");
const recordingFile = path.join(state, "recording.json");
const simulatorScript = path.join(root, "scripts/ci-simulator.sh");
const usage = `Usage: pnpm probe <Class[/testMethod]>...
       pnpm probe page <name> [--largest]
       pnpm probe <tool> [file] [key=value]... [json] [--page <name>] [--largest]
       pnpm probe stop`;

const toolNames = new Set(
  devtoolsTools(createSession(root)).map((tool) => tool.name),
);
const fileTools = new Set(["screenshot", "record_start", "replay"]);
const selectorFields = new Map([
  ["tree", "root"],
  ["find", "selector"],
  ["screenshot", "target"],
  ["tap", "target"],
  ["type_text", "target"],
  ["press_key", "target"],
  ["scroll", "target"],
  ["swipe", "target"],
  ["layout", "target"],
]);
const selectorKeys = new Set([
  "id",
  "testid",
  "label",
  "text",
  "name",
  "index",
]);
const appOps = new Set<Op["op"]>(["logs", "clock", "perf"]);

function readArgument(
  command: ToolCommand,
  selector: Record<string, string | number>,
  arg: string,
  next: () => string | undefined,
): string | undefined {
  const key = arg.slice(0, Math.max(arg.indexOf("="), 0));
  if (arg === "--largest") return undefined;
  if (arg === "--page") {
    command.page = next();
    return command.page == null
      ? "--page needs a catalog page name."
      : undefined;
  }
  if (arg.startsWith("{")) {
    try {
      Object.assign(command.args, JSON.parse(arg) as object);
      return undefined;
    } catch {
      return `${arg} isn't valid JSON.`;
    }
  }
  if (fileTools.has(command.tool) && command.file == null) {
    command.file = path.resolve(process.env.INIT_CWD ?? process.cwd(), arg);
    return undefined;
  }
  if (!selectorFields.has(command.tool) || !selectorKeys.has(key))
    return `${command.tool} doesn't take ${arg}.`;
  const value = arg.slice(key.length + 1);
  selector[key] = key === "id" || key === "index" ? Number(value) : value;
  return undefined;
}

function parseTool(tool: string, rest: Array<string>): Command {
  const command: ToolCommand = {
    kind: "tool",
    tool,
    args: {},
    largest: rest.includes("--largest"),
  };
  const selector: Record<string, string | number> = {};
  const queue = rest[Symbol.iterator]();
  for (const arg of queue) {
    const error = readArgument(
      command,
      selector,
      arg,
      () => queue.next().value,
    );
    if (error != null) return { kind: "usage", error };
  }
  if (fileTools.has(tool) && command.file == null)
    return { kind: "usage", error: `${tool} needs a file.` };
  if (tool !== "screenshot" && command.file != null)
    command.args.file = command.file;
  const field = selectorFields.get(tool);
  if (field != null && Object.keys(selector).length > 0)
    command.args[field] = selector;
  return command;
}

export function parseCommand(argv: Array<string>): Command {
  const [first, ...rest] = argv;
  if (first == null || first === "--help") return { kind: "usage" };
  if (first === "stop") return { kind: "stop" };
  if (first === "page")
    return rest[0] == null || rest[0].startsWith("--")
      ? { kind: "usage", error: "page needs a catalog page name." }
      : { kind: "page", page: rest[0], largest: rest.includes("--largest") };
  return toolNames.has(first)
    ? parseTool(first, rest)
    : { kind: "tests", tests: argv };
}

const started = Date.now();
const elapsed = () => `${((Date.now() - started) / 1000).toFixed(1)} s`;
const log = (message: string) => console.warn(`[${elapsed()}] ${message}`);

const bundle = new Set(
  ["app.js", "app.js.map", "app.snapshot"].map((name) =>
    path.join(root, "example/ios/SvelteHost/Resources", name),
  ),
);

function fingerprint(entries: Array<string>): string {
  const hash = createHash("sha1");
  const visit = (file: string) => {
    if (!existsSync(file) || bundle.has(file)) return;
    const stat = statSync(file);
    if (stat.isDirectory()) {
      const names = readdirSync(file).toSorted((a, b) => a.localeCompare(b));
      for (const name of names)
        if (!name.startsWith(".")) visit(path.join(file, name));
      return;
    }
    hash.update(`${file}:${stat.size}:${stat.mtimeMs}\n`);
  };
  for (const entry of entries) visit(path.join(root, entry));
  return hash.digest("hex");
}

function readJSON<T>(file: string): T | undefined {
  if (!existsSync(file)) return undefined;
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function isListening(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect(port, "127.0.0.1");
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() =>
        typeof address === "object" && address != null
          ? resolve(address.port)
          : reject(new Error("No free port")),
      );
    });
  });
}

function simulator(): string {
  const prefix = `sn-probe-${createHash("sha1").update(root).digest("hex").slice(0, 8)}-`;
  const output = execFileSync(simulatorScript, ["pick", "iPhone"], {
    cwd: root,
    env: { ...process.env, SIMULATOR_PREFIX: prefix, GITHUB_ENV: "/dev/null" },
    encoding: "utf8",
  });
  const udid = /Using simulator (\S+)/.exec(output)?.[1];
  if (udid == null) throw new Error(output);
  execFileSync("xcrun", ["simctl", "bootstatus", udid, "-b"], {
    stdio: "ignore",
  });
  return udid;
}

function stop(server: Server | undefined) {
  if (server != null && isAlive(server.pid)) process.kill(-server.pid);
}

async function ensureServer(): Promise<number> {
  mkdirSync(state, { recursive: true });
  const js = () => fingerprint(["src", "example/src", "vite.config.ts"]);
  if (readJSON<string>(path.join(state, "js.json")) !== js()) {
    log("bundling the example app");
    execFileSync("pnpm", ["run", "build"], { cwd: root, stdio: "ignore" });
    writeFileSync(path.join(state, "js.json"), JSON.stringify(js()));
  }
  const udid = simulator();
  const swift = fingerprint([
    "Sources",
    "Package.swift",
    "example/ios/project.yml",
    "example/ios/SvelteHost",
    "example/ios/SvelteHostUITests",
  ]);
  const server = readJSON<Server>(serverFile);
  if (
    server?.swift === swift &&
    server.udid === udid &&
    isAlive(server.pid) &&
    (await isListening(server.port))
  )
    return server.port;
  stop(server);
  if (readJSON<string>(path.join(state, "swift.json")) !== swift) {
    log("building the app and its UI tests");
    execFileSync(
      "xcodegen",
      ["generate", "--quiet", "--spec", "example/ios/project.yml"],
      { cwd: root, stdio: "ignore" },
    );
    execFileSync(
      "xcodebuild",
      [
        "build-for-testing",
        "-quiet",
        ...destination(udid),
        "COMPILATION_CACHE_ENABLE_CACHING=YES",
        "CODE_SIGN_IDENTITY=-",
        "CODE_SIGN_STYLE=Manual",
        "DEVELOPMENT_TEAM=",
      ],
      { cwd: root, stdio: ["ignore", "ignore", "inherit"] },
    );
    writeFileSync(path.join(state, "swift.json"), JSON.stringify(swift));
  }
  log("starting the resident test runner");
  const port = await freePort();
  const output = openSync(path.join(state, "server.log"), "w");
  const child = spawn(
    "sh",
    [
      "-c",
      'xcodebuild "$@"; xcrun simctl shutdown "$PROBE_SIMULATOR"',
      "sh",
      "test-without-building",
      ...destination(udid),
      "-only-testing:SvelteHostUITests/ProbeServer/testServe",
    ],
    {
      cwd: root,
      detached: true,
      stdio: ["ignore", output, output],
      env: {
        ...process.env,
        PROBE_SIMULATOR: udid,
        TEST_RUNNER_SVELTE_PROBE_PORT: String(port),
      },
    },
  );
  child.unref();
  if (child.pid == null) throw new Error("xcodebuild didn't start");
  writeFileSync(
    serverFile,
    JSON.stringify({ pid: child.pid, port, swift, udid } satisfies Server),
  );
  const deadline = Date.now() + 300_000;
  while (!(await isListening(port))) {
    if (!isAlive(child.pid) || Date.now() > deadline)
      throw new Error(
        `The resident test runner didn't start. See ${path.join(state, "server.log")}.`,
      );
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return port;
}

function destination(udid: string): Array<string> {
  return [
    "-project",
    "example/ios/SvelteHost.xcodeproj",
    "-scheme",
    "SvelteHost",
    "-destination",
    `id=${udid}`,
    "-derivedDataPath",
    "build/derived",
  ];
}

async function request<T>(port: number, body: object): Promise<T> {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, "127.0.0.1");
    let buffer = "";
    socket.setEncoding("utf8");
    socket.on("connect", () => socket.write(`${JSON.stringify(body)}\n`));
    socket.on("data", (chunk: string) => {
      buffer += chunk;
    });
    socket.on("end", () => {
      try {
        resolve(JSON.parse(buffer) as T);
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
    socket.on("error", reject);
  });
}

function shutDown(): number {
  const server = readJSON<Server>(serverFile);
  stop(server);
  if (server != null)
    spawnSync("xcrun", ["simctl", "shutdown", server.udid], {
      stdio: "ignore",
    });
  return 0;
}

async function runTool(port: number, command: ToolCommand): Promise<number> {
  let opening: { page?: string; largest?: boolean } = {
    page: command.page,
    largest: command.largest,
  };
  const send = async (op: Op): Promise<ReplyEnvelope> => {
    if (appOps.has(op.op))
      return {
        id: 0,
        ok: false,
        error: {
          code: "unsupported",
          message: `The probe's app runs the built bundle, which has no devtools app, so ${op.op} needs the dev server (sveltenative ios).`,
        },
      };
    const reply = await request<Reply>(port, {
      inspect: JSON.stringify(op),
      ...opening,
    });
    opening = {};
    return { id: 0, ...reply };
  };
  const session = createSession(root, {
    send,
    recording: readJSON<Recording>(recordingFile) ?? null,
  });
  const tool = devtoolsTools(session).find(({ name }) => name === command.tool);
  if (tool == null) return 2;
  const result = await tool.run(command.args);
  const recording = session.recording();
  if (recording == null) rmSync(recordingFile, { force: true });
  else writeFileSync(recordingFile, JSON.stringify(recording));
  const image = result.content.find((part) => part.type === "image");
  const text = result.content.find((part) => part.type === "text");
  let output = result.structuredContent ?? { error: text?.text };
  if (image != null && command.file != null && command.tool === "screenshot") {
    writeFileSync(command.file, Buffer.from(image.data, "base64"));
    output = { ...(typeof output === "object" && output), file: command.file };
  }
  process.stdout.write(`${JSON.stringify(output)}\n`);
  return result.isError === true ? 1 : 0;
}

async function main(args: Array<string>): Promise<number> {
  const command = parseCommand(args);
  if (command.kind === "usage") {
    if (command.error != null) console.warn(command.error);
    console.warn(usage);
    return args[0] === "--help" ? 0 : 2;
  }
  if (command.kind === "stop") return shutDown();
  const port = await ensureServer();
  if (command.kind === "tool") return runTool(port, command);
  log("running");
  const outcomes = await request<Array<Outcome>>(
    port,
    command.kind === "page"
      ? { page: command.page, largest: command.largest }
      : { tests: command.tests },
  );
  for (const outcome of outcomes) {
    process.stdout.write(
      `${outcome.passed ? "passed" : "FAILED"} ${outcome.seconds.toFixed(1)} s ${outcome.name}\n`,
    );
    for (const issue of outcome.issues) process.stdout.write(`  ${issue}\n`);
  }
  const passed = outcomes.filter((outcome) => outcome.passed).length;
  log(`${passed} of ${outcomes.length} passed`);
  return outcomes.length > 0 && passed === outcomes.length ? 0 : 1;
}

if (process.argv[1] === import.meta.filename)
  process.exitCode = await main(process.argv.slice(2));
