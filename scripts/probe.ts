import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import net from "node:net";
import path from "node:path";
import process from "node:process";

type Outcome = {
  name: string;
  passed: boolean;
  seconds: number;
  issues: Array<string>;
};
type Server = { pid: number; port: number; swift: string; udid: string };

const root = path.resolve(import.meta.dirname, "..");
const state = path.join(root, "build/probe");
const serverFile = path.join(state, "server.json");
const simulatorScript = path.join(root, "scripts/ci-simulator.sh");
const usage =
  "Usage: pnpm probe <Class[/testMethod]>... | pnpm probe page <name> [--largest] | pnpm probe stop";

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
  if (server != null && isAlive(server.pid)) process.kill(server.pid);
}

async function ensureServer(): Promise<number> {
  mkdirSync(state, { recursive: true });
  const js = fingerprint(["src", "example/src", "vite.config.ts"]);
  if (readJSON<string>(path.join(state, "js.json")) !== js) {
    log("bundling the example app");
    execFileSync("pnpm", ["run", "build"], { cwd: root, stdio: "ignore" });
    writeFileSync(path.join(state, "js.json"), JSON.stringify(js));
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
    "xcodebuild",
    [
      "test-without-building",
      ...destination(udid),
      "-only-testing:SvelteHostUITests/ProbeServer/testServe",
    ],
    {
      cwd: root,
      detached: true,
      stdio: ["ignore", output, output],
      env: { ...process.env, TEST_RUNNER_SVELTE_PROBE_PORT: String(port) },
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

async function request(port: number, body: object): Promise<Array<Outcome>> {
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
        resolve(JSON.parse(buffer) as Array<Outcome>);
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

async function main(args: Array<string>): Promise<number> {
  if (args.length === 0 || args.includes("--help")) {
    console.warn(usage);
    return args.length === 0 ? 2 : 0;
  }
  if (args[0] === "stop") return shutDown();
  if (args[0] === "page" && args[1] == null) {
    console.warn(usage);
    return 2;
  }
  const body =
    args[0] === "page"
      ? { page: args[1], largest: args.includes("--largest") }
      : { tests: args };
  const port = await ensureServer();
  log("running");
  const outcomes = await request(port, body);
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

process.exitCode = await main(process.argv.slice(2));
