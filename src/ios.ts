import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { parseArgs } from "node:util";

type Device = {
  udid: string;
  name: string;
  state: string;
  isAvailable: boolean;
};

export type DeviceList = { devices: Record<string, Array<Device>> };

export type Run = (
  command: string,
  args: Array<string>,
  isVisible?: boolean,
) => string;

type Options = {
  cwd: string;
  env: Record<string, string | undefined>;
  run: Run;
  print: (line: string) => void;
};

function runtimeVersion(runtime: string): Array<number> | null {
  const match = /\.iOS-(\d+(?:-\d+)*)(?:-[A-Za-z][\w-]*)?$/.exec(runtime);
  return match?.[1]?.split("-").map(Number) ?? null;
}

function newerFirst(a: Array<number>, b: Array<number>): number {
  for (const [index, part] of a.entries()) {
    const other = b[index] ?? 0;
    if (part !== other) return other - part;
  }
  return b.length - a.length;
}

export function pickSimulator(
  list: DeviceList,
  wanted: string | undefined,
): Device | undefined {
  const runtimes: Array<{ version: Array<number>; devices: Array<Device> }> =
    [];
  for (const [runtime, devices] of Object.entries(list.devices)) {
    const version = runtimeVersion(runtime);
    if (version == null) continue;
    runtimes.push({
      version,
      devices: devices.filter(({ isAvailable }) => isAvailable),
    });
  }
  const available = runtimes
    .toSorted((a, b) => newerFirst(a.version, b.version))
    .flatMap(({ devices }) => devices);
  if (wanted != null && wanted !== "")
    return available.find(
      ({ udid, name }) => udid === wanted || name === wanted,
    );
  const phones = available.filter(({ name }) => name.startsWith("iPhone"));
  return phones.find(({ state }) => state === "Booted") ?? phones[0];
}

export function project(cwd: string): string {
  const folder = path.join(cwd, "ios");
  const found = existsSync(folder)
    ? readdirSync(folder).filter((name) => name.endsWith(".xcodeproj"))
    : [];
  const [first] = found;
  if (first == null)
    throw new Error(
      "There's no Xcode project in ios/. Run sveltenative ios from the app's folder.",
    );
  return path.join(folder, first);
}

function scheme(run: Run, xcodeproj: string): string {
  const name = path.basename(xcodeproj, ".xcodeproj");
  const listed = JSON.parse(
    run("xcodebuild", ["-list", "-json", "-project", xcodeproj]),
  ) as { project?: { schemes?: Array<string> } };
  const schemes = listed.project?.schemes ?? [];
  return schemes.includes(name) ? name : (schemes[0] ?? name);
}

function packageManager(env: Options["env"]): string {
  const agent = env.npm_config_user_agent?.split("/", 1)[0];
  return agent == null || agent === "" ? "npm" : agent;
}

function product(derived: string, name: string, configuration: string): string {
  const folder = path.join(
    derived,
    "Build",
    "Products",
    `${configuration}-iphonesimulator`,
  );
  const apps = existsSync(folder)
    ? readdirSync(folder).filter((entry) => entry.endsWith(".app"))
    : [];
  const app = apps.includes(`${name}.app`) ? `${name}.app` : apps[0];
  if (app == null)
    throw new Error(`xcodebuild didn't produce an app in ${folder}.`);
  return path.join(folder, app);
}

function didOpenSimulator(run: Run, udid: string): boolean {
  try {
    run("open", [
      "-b",
      "com.apple.iphonesimulator",
      "--args",
      "-CurrentDeviceUDID",
      udid,
    ]);
    return true;
  } catch {
    return false;
  }
}

const usage = `Usage: sveltenative ios [--simulator <name or UDID>] [--route <path>] [--release]

Builds the bundle and the app, then installs and launches it on a simulator.
With --release, it builds the Release configuration, as the App Store build is.
Without --simulator, it uses SVELTENATIVE_SIM, then a booted iPhone, then the first iPhone on the newest iOS runtime.`;

function system(): Options {
  return {
    cwd: process.cwd(),
    env: process.env,
    run: (command, commandArgs, isVisible = false) =>
      execFileSync(command, commandArgs, {
        encoding: "utf8",
        stdio: isVisible ? "inherit" : ["ignore", "pipe", "inherit"],
      }),
    print: (line) => process.stdout.write(`${line}\n`),
  };
}

export async function ios(
  args: Array<string>,
  { cwd, env, run, print }: Options = system(),
): Promise<void> {
  const { values } = parseArgs({
    args,
    options: {
      simulator: { type: "string" },
      route: { type: "string" },
      release: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
    strict: true,
  });
  if (values.help === true) {
    print(usage);
    return;
  }
  const xcodeproj = project(cwd);
  const list = JSON.parse(
    run("xcrun", ["simctl", "list", "devices", "available", "--json"]),
  ) as DeviceList;
  const wanted = values.simulator ?? env.SVELTENATIVE_SIM;
  const device = pickSimulator(list, wanted);
  if (device == null)
    throw new Error(
      wanted == null
        ? "There's no available iPhone simulator. Add one in Xcode's Devices and Simulators window."
        : `No available simulator has the name or UDID "${wanted}". xcrun simctl list devices available lists them.`,
    );
  run(packageManager(env), ["run", "build"], true);
  const name = scheme(run, xcodeproj);
  const derived = path.join(cwd, ".sveltenative", "ios");
  const configuration = values.release === true ? "Release" : "Debug";
  print(`Building ${name} for ${device.name}…`);
  run(
    "xcodebuild",
    [
      "build",
      "-project",
      xcodeproj,
      "-scheme",
      name,
      "-configuration",
      configuration,
      "-destination",
      `id=${device.udid}`,
      "-derivedDataPath",
      derived,
      "-quiet",
    ],
    true,
  );
  run("xcrun", ["simctl", "bootstatus", device.udid, "-b"]);
  const isShown = didOpenSimulator(run, device.udid);
  const app = product(derived, name, configuration);
  const bundle = run("plutil", [
    "-extract",
    "CFBundleIdentifier",
    "raw",
    "-o",
    "-",
    path.join(app, "Info.plist"),
  ]).trim();
  run("xcrun", ["simctl", "install", device.udid, app]);
  run("xcrun", [
    "simctl",
    "launch",
    "--terminate-running-process",
    device.udid,
    bundle,
    ...(values.route == null ? [] : ["-route", values.route]),
  ]);
  print(`Launched ${bundle} on ${device.name} (${device.udid}).`);
  if (!isShown)
    print(
      `The Simulator app didn't open, so the app is running on ${device.name} without a window. Open Simulator from Xcode to see it.`,
    );
}
