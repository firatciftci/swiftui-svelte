import type { Readable, Writable } from "node:stream";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import process from "node:process";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";

type Manifest = {
  version: string;
  peerDependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};

const root = path.resolve(import.meta.dirname, "..");

const tools = [
  "@sveltejs/vite-plugin-svelte",
  "eslint",
  "eslint-plugin-svelte",
  "svelte-check",
  "typescript",
  "typescript-eslint",
  "vite",
];

function manifest(): Manifest {
  return JSON.parse(
    readFileSync(path.join(root, "package.json"), "utf8"),
  ) as Manifest;
}

function range(version: string): string {
  return /^\d/.test(version) ? `^${version}` : version;
}

const folded: Readonly<Record<string, string>> = {
  ı: "i",
  ß: "ss",
  æ: "ae",
  Æ: "Ae",
  œ: "oe",
  Œ: "Oe",
  ø: "o",
  Ø: "O",
  đ: "d",
  Đ: "D",
  ð: "d",
  Ð: "D",
  ł: "l",
  Ł: "L",
  þ: "th",
  Þ: "Th",
};

function ascii(text: string): string {
  let result = "";
  for (const character of text.normalize("NFKD"))
    result += folded[character] ?? character;
  return result.replaceAll(/\p{M}/gu, "");
}

function words(text: string): Array<string> {
  return text.split(/[^\p{L}\p{N}]+/u).filter((word) => word !== "");
}

function pascal(parts: Array<string>): string {
  const first = parts.findIndex((word) => /^\p{L}/u.test(word));
  const ordered =
    first <= 0 ? parts : [...parts.slice(first), ...parts.slice(0, first)];
  let result = "";
  for (const word of ordered) {
    const [head = "", ...rest] = word;
    result += head.toUpperCase() + rest.join("");
  }
  return result;
}

const bundlePattern = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

function invalidBundleID(id: string): string {
  return `"${id}" isn't a valid bundle ID. Use letters, numbers, and hyphens in two or more parts separated by periods, such as com.example.myapp.`;
}

export function names(
  directory: string,
  name?: string,
): { app: string; displayName: string; packageName: string; bundleID: string } {
  const base = path.basename(path.resolve(directory));
  const source = name ?? base;
  const target = pascal(
    words(ascii(source))
      .map((word) => word.replaceAll(/[^a-z0-9]/gi, ""))
      .filter((word) => word !== ""),
  );
  const app = target === "" || /^\d/.test(target) ? `App${target}` : target;
  const title = pascal(words(base));
  const displayName = name ?? (title === "" ? app : title);
  const slug = ascii(base)
    .toLowerCase()
    .replaceAll(/[^a-z0-9._~-]+/g, "-")
    .replace(/^[._-]+/, "")
    .replace(/-+$/, "");
  const packageName = slug === "" ? app.toLowerCase() : slug;
  return {
    app,
    displayName,
    packageName,
    bundleID: `com.example.${app.toLowerCase()}`,
  };
}

const escapes: Readonly<Record<string, (text: string) => string>> = {
  ".plist": (text) =>
    text
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;"),
  ".yml": (text) => JSON.stringify(text).slice(1, -1),
  ".svelte": (text) =>
    text
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;")
      .replaceAll("{", "&#123;")
      .replaceAll("}", "&#125;"),
};

const extras = new Set(["_layouts", "_tests"]);

function copy(
  source: string,
  target: string,
  replace: (text: string, file: string) => string,
): void {
  mkdirSync(target, { recursive: true });
  const entries = readdirSync(source, { withFileTypes: true });
  for (const entry of entries) {
    if (extras.has(entry.name)) continue;
    const name = replace(
      entry.name === "_gitignore" ? ".gitignore" : entry.name,
      "",
    );
    const from = path.join(source, entry.name);
    const to = path.join(target, name);
    if (entry.isDirectory()) copy(from, to, replace);
    else writeFileSync(to, replace(readFileSync(from, "utf8"), name));
  }
}

const layouts = ["stack", "tabs", "split"] as const;

type Layout = (typeof layouts)[number];

export function create(
  directory: string,
  {
    name,
    bundleID: requestedBundleID,
    layout = "stack",
    hasTests = false,
  }: {
    name?: string;
    bundleID?: string;
    layout?: Layout;
    hasTests?: boolean;
  } = {},
): { app: string; displayName: string; target: string } {
  const target = path.resolve(directory);
  if (existsSync(target) && readdirSync(target).length > 0) {
    throw new Error(`${directory} isn't empty. Pick a new folder for the app.`);
  }
  if (requestedBundleID != null && !bundlePattern.test(requestedBundleID)) {
    throw new Error(invalidBundleID(requestedBundleID));
  }
  const { version, peerDependencies, devDependencies } = manifest();
  const names_ = names(directory, name);
  const { app, displayName, packageName } = names_;
  const bundleID = requestedBundleID ?? names_.bundleID;
  const replacements: Array<[string, string]> = [
    ["__APP_NAME__", app],
    ["__BUNDLE_ID__", bundleID],
    ["99.99.99", version],
  ];
  const replace = (text: string, file: string): string => {
    const escape = escapes[path.extname(file)] ?? ((value: string) => value);
    let result = text.split("__DISPLAY_NAME__").join(escape(displayName));
    for (const [placeholder, value] of replacements)
      result = result.split(placeholder).join(value);
    return result;
  };
  const template = path.join(root, "template");
  copy(template, target, replace);
  if (layout !== "stack") {
    const file = path.join(target, "src", "App.svelte");
    const text = readFileSync(
      path.join(template, "_layouts", `${layout}.svelte`),
      "utf8",
    );
    writeFileSync(file, replace(text, file));
  }
  if (hasTests) copy(path.join(template, "_tests"), target, replace);
  const dependencies: Record<string, string> = {
    "swiftui-svelte": `^${version}`,
    svelte: peerDependencies.svelte ?? "~5.59.0",
  };
  const toolNames = hasTests ? [...tools, "vitest"] : tools;
  for (const tool of toolNames) {
    const toolVersion = devDependencies[tool];
    if (toolVersion != null) dependencies[tool] = range(toolVersion);
  }
  const sorted = Object.fromEntries(
    Object.entries(dependencies).toSorted(([a], [b]) => a.localeCompare(b)),
  );
  const pkg = {
    name: packageName,
    private: true,
    type: "module",
    scripts: {
      dev: "vite",
      serve: "vite --host",
      build: "vite build",
      check: "swiftui-svelte sync && svelte-check",
      lint: "eslint .",
      ios: "swiftui-svelte ios",
      ...(hasTests && { test: "vitest run" }),
    },
    devDependencies: sorted,
  };
  writeFileSync(
    path.join(target, "package.json"),
    `${JSON.stringify(pkg, null, 2)}\n`,
  );
  return { app, displayName, target };
}

const createUsage = (
  command: string,
): string => `Usage: ${command} [folder] [options]

Creates a Svelte app with an Xcode project in the folder, my-app by default.

Options:
  --name <name>       The app's name on the home screen. Defaults to a name made from the folder's.
  --bundle-id <id>    The bundle ID, such as com.example.myapp. Defaults to com.example followed by the app name in lowercase.
  --layout <layout>   The root layout: stack, tabs, or split. Defaults to stack.
  --tests             Adds Vitest and an example test.
  -h, --help          Shows these options.`;

const usage = `Usage: swiftui-svelte create [folder] [options]
       swiftui-svelte sync
       swiftui-svelte ios [--simulator <name or UDID>] [--route <path>]
       swiftui-svelte doctor
       swiftui-svelte --version

Run swiftui-svelte create --help or swiftui-svelte ios --help to see their options.`;

function parseCreate(args: Array<string>): {
  directory?: string;
  name?: string;
  bundleID?: string;
  layout?: Layout;
  hasTests?: boolean;
  isHelp: boolean;
} {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      strict: true,
      options: {
        name: { type: "string" },
        "bundle-id": { type: "string" },
        layout: { type: "string" },
        tests: { type: "boolean" },
        help: { type: "boolean", short: "h" },
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const unknown = /^Unknown option '([^']+)'/.exec(message);
    throw new Error(
      unknown == null
        ? `${message} Run swiftui-svelte create --help to see its options.`
        : `swiftui-svelte create doesn't have a ${unknown[1] ?? ""} option. Run swiftui-svelte create --help to see its options.`,
      { cause: error },
    );
  }
  const { values, positionals } = parsed;
  if (positionals.length > 1)
    throw new Error(
      `swiftui-svelte create takes one folder, but got ${String(positionals.length)}: ${positionals.join(", ")}.`,
    );
  const layout = layouts.find((candidate) => candidate === values.layout);
  if (layout == null && values.layout != null)
    throw new Error(
      `The layout must be stack, tabs, or split, not "${values.layout}".`,
    );
  return {
    directory: positionals[0],
    name: values.name,
    bundleID: values["bundle-id"],
    layout,
    hasTests: values.tests,
    isHelp: values.help === true,
  };
}

function report(
  output: Writable,
  { displayName }: { displayName: string },
  directory: string,
  hasTests: boolean,
): void {
  const lines = [
    `Created ${displayName} in ${directory}.`,
    "",
    "Next steps:",
    `  cd ${directory}`,
    "  npm install",
    "  npm run ios",
    "",
    "Run npm run dev while you work, and the simulator reloads when you save.",
    ...(hasTests ? ["Run npm test to run the tests."] : []),
  ];
  output.write(`${lines.join("\n")}\n`);
}

async function ask(
  lines: AsyncIterator<string, undefined>,
  output: Writable,
  question: string,
  answer: (text: string) => string | undefined,
  retry: (text: string) => string = () => "",
): Promise<string> {
  output.write(question);
  for (;;) {
    const line = await lines.next();
    if (line.done === true)
      throw new Error("The terminal closed before the app was created.");
    const text = line.value.trim();
    const result = answer(text);
    if (result != null) return result;
    output.write(`${retry(text)}\n${question}`);
  }
}

function processTerminal(): {
  input: Readable;
  output: Writable;
  isInteractive: boolean;
} {
  return {
    input: process.stdin,
    output: process.stdout,
    isInteractive: process.stdin.isTTY,
  };
}

export async function start(
  args: Array<string>,
  {
    input,
    output,
    isInteractive,
  }: {
    input: Readable;
    output: Writable;
    isInteractive: boolean;
  } = processTerminal(),
): Promise<void> {
  await attempt(async () => {
    const options = parseCreate(args);
    if (options.isHelp) {
      output.write(
        `${createUsage(isInteractive ? "npm create swiftui-svelte@latest" : "swiftui-svelte create")}\n`,
      );
      return;
    }
    if (!isInteractive) {
      const directory = options.directory ?? "my-app";
      report(
        output,
        create(directory, options),
        directory,
        options.hasTests === true,
      );
      return;
    }
    const reader = createInterface({ input, terminal: false });
    const lines: AsyncIterator<string, undefined> =
      reader[Symbol.asyncIterator]();
    try {
      const directory =
        options.directory ??
        (await ask(lines, output, "Folder for the app (my-app): ", (text) =>
          text === "" ? "my-app" : text,
        ));
      const derived = names(directory);
      const name =
        options.name ??
        (await ask(
          lines,
          output,
          `App name (${derived.displayName}): `,
          (text) => (text === "" ? derived.displayName : text),
        ));
      const fallback = names(directory, name).bundleID;
      const bundleID =
        options.bundleID ??
        (await ask(
          lines,
          output,
          `Bundle ID (${fallback}): `,
          (text) => {
            const id = text === "" ? fallback : text;
            return bundlePattern.test(id) ? id : undefined;
          },
          (text) => invalidBundleID(text),
        ));
      const layout =
        options.layout ??
        layouts[
          Number(
            await ask(
              lines,
              output,
              "Root layout\n  1. Navigation stack\n  2. Tabs\n  3. Split view\nChoose one (1): ",
              (text) =>
                ["", "1", "2", "3"].includes(text)
                  ? String(Math.max(Number(text) - 1, 0))
                  : undefined,
              () => "Enter 1, 2, or 3.",
            ),
          )
        ];
      const hasTests =
        options.hasTests ??
        (await ask(
          lines,
          output,
          "Add Vitest with an example test? (y/N): ",
          (text) => {
            const reply = text.toLowerCase();
            if (["", "n", "no"].includes(reply)) return "n";
            return ["y", "yes"].includes(reply) ? "y" : undefined;
          },
          () => "Enter y or n.",
        )) === "y";
      report(
        output,
        create(directory, { name, bundleID, layout, hasTests }),
        directory,
        hasTests,
      );
    } finally {
      reader.close();
    }
  });
}

async function attempt(work: () => Promise<void> | void): Promise<void> {
  try {
    await work();
  } catch (error) {
    console.warn(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

export async function run(
  args: Array<string>,
  output: Writable = process.stdout,
): Promise<void> {
  const [command] = args;
  if (command === "--version" || command === "-v") {
    output.write(`${manifest().version}\n`);
    return;
  }
  if (command === "--help" || command === "-h") {
    output.write(`${usage}\n`);
    return;
  }
  if (command === "sync") {
    await attempt(async () => {
      const { sync } = await import("./sync.ts");
      await sync();
    });
    return;
  }
  if (command === "ios") {
    await attempt(async () => {
      const { ios } = await import("./ios.ts");
      await ios(args.slice(1));
    });
    return;
  }
  if (command === "doctor") {
    await attempt(async () => {
      const { doctor } = await import("./doctor.ts");
      const { isHealthy } = await doctor();
      if (!isHealthy) process.exitCode = 1;
    });
    return;
  }
  if (command !== "create") {
    console.warn(usage);
    process.exitCode = 1;
    return;
  }
  await start(args.slice(1), {
    input: process.stdin,
    output,
    isInteractive: false,
  });
}
