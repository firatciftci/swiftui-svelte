import { Buffer } from "node:buffer";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import process from "node:process";
import { compile, preprocess } from "svelte/compiler";
import { svelteNativePreprocess } from "../src/preprocess.ts";

type Status = "works" | "setup" | "partial" | "server" | "none" | "unchecked";
type Config = {
  commit: string;
  packages: Record<string, { status: Status; note: string }>;
};
type Category = { title: string; names: Array<string> };
type Compiled = { files: number; compiled: number };
type Report = {
  testResults: Array<{
    assertionResults: Array<{ ancestorTitles: Array<string>; status: string }>;
  }>;
};

const root = path.resolve(import.meta.dirname, "..");
const directory = path.join(root, "test/ecosystem");
const config = JSON.parse(
  readFileSync(path.join(directory, "packages.json"), "utf8"),
) as Config;
const cache = path.join(root, "node_modules/.cache/sveltenative-ecosystem");
const page = path.join(root, "documentation/docs/98-reference/60-ecosystem.md");
const labels: Record<Status, string> = {
  works: "Works",
  setup: "Works with setup",
  partial: "Partly works",
  server: "Build or server only",
  none: "Doesn't run",
  unchecked: "Not checked yet",
};
const problems: Array<string> = [];

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.text();
}

async function categoriesAt(ref: string): Promise<Array<Category>> {
  const source = await fetchText(
    `https://raw.githubusercontent.com/sveltejs/svelte.dev/${ref}/apps/svelte.dev/src/lib/packages-meta.ts`,
  );
  const featured = source.slice(0, source.indexOf("const OFFICIAL"));
  const found: Array<Category> = [];
  const fields = featured.matchAll(/\b(title|name): '([^']+)'/g);
  for (const [, key, value = ""] of fields) {
    if (key === "title") found.push({ title: value, names: [] });
    else found.at(-1)?.names.push(value);
  }
  return found;
}

async function download(name: string): Promise<string> {
  const manifest = JSON.parse(
    await fetchText(`https://registry.npmjs.org/${name}/latest`),
  ) as { version: string; dist: { tarball: string } };
  const target = path.join(
    cache,
    `${name.replace("/", "+")}@${manifest.version}`,
  );
  if (existsSync(path.join(target, "package.json"))) return target;
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  const response = await fetch(manifest.dist.tarball);
  if (!response.ok)
    throw new Error(`${manifest.dist.tarball} answered ${response.status}`);
  const archive = `${target}.tgz`;
  writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
  execFileSync("tar", ["-xzf", archive, "-C", target, "--strip-components=1"]);
  rmSync(archive);
  return target;
}

function svelteFiles(folder: string): Array<string> {
  const found: Array<string> = [];
  const entries = readdirSync(folder, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) found.push(...svelteFiles(full));
    else if (entry.name.endsWith(".svelte")) found.push(full);
  }
  return found;
}

async function canCompile(file: string): Promise<boolean> {
  try {
    const { code } = await preprocess(
      readFileSync(file, "utf8"),
      svelteNativePreprocess(),
      { filename: file },
    );
    compile(code, {
      filename: file,
      generate: "client",
      runes: true,
      experimental: {
        async: true,
        customRenderer: "@sveltenative/swiftui/renderer",
      },
    });
    return true;
  } catch {
    return false;
  }
}

async function compilePackage(name: string): Promise<Compiled> {
  const files = svelteFiles(await download(name));
  let compiled = 0;
  for (const file of files) if (await canCompile(file)) compiled += 1;
  return { files: files.length, compiled };
}

function renderTests(): Map<string, boolean> {
  const output = path.join(cache, "render-tests.json");
  rmSync(output, { force: true });
  try {
    execFileSync(
      path.join(root, "node_modules/.bin/vitest"),
      ["run", "test/ecosystem", "--reporter=json", `--outputFile=${output}`],
      { cwd: root, stdio: "ignore" },
    );
  } catch {}
  const results = new Map<string, boolean>();
  if (!existsSync(output)) {
    problems.push("The render tests in test/ecosystem didn't run.");
    return results;
  }
  const report = JSON.parse(readFileSync(output, "utf8")) as Report;
  for (const file of report.testResults) {
    for (const test of file.assertionResults) {
      const [name] = test.ancestorTitles;
      if (name == null) continue;
      results.set(
        name,
        (results.get(name) ?? true) && test.status === "passed",
      );
    }
  }
  return results;
}

function components({ files, compiled }: Compiled): string {
  if (files === 0) return "";
  if (compiled === files) return "All";
  return compiled === 0 ? "None" : "Some";
}

function check(
  name: string,
  status: Status,
  compiled: Compiled,
  passes: boolean | undefined,
): void {
  const isRunning = status === "works" || status === "setup";
  if (isRunning && compiled.compiled < compiled.files)
    problems.push(
      `${name} is marked "${labels[status]}", but only ${compiled.compiled} of its ${compiled.files} components compile.`,
    );
  if (passes === false && status !== "none")
    problems.push(
      `${name} is marked "${labels[status]}", but its render test fails.`,
    );
  if (passes === true && (status === "unchecked" || status === "none"))
    problems.push(
      `${name} passes its render test, but it's marked "${labels[status]}".`,
    );
}

function compare(pinned: Array<Category>, latest: Array<Category>): void {
  const before = pinned.flatMap((category) => category.names);
  const after = latest.flatMap((category) => category.names);
  const added = after.filter((name) => !before.includes(name));
  const removed = before.filter((name) => !after.includes(name));
  const list = (names: Array<string>): string =>
    names.length === 0 ? "none" : names.join(", ");
  if (added.length > 0 || removed.length > 0)
    problems.push(
      `svelte.dev's list changed since ${config.commit}. Added: ${list(added)}. Removed: ${list(removed)}. Update the commit and the entries in test/ecosystem/packages.json.`,
    );
}

const pinned = await categoriesAt(config.commit);
compare(pinned, await categoriesAt("main"));
const listed = [...new Set(pinned.flatMap((category) => category.names))];
for (const name of listed)
  if (config.packages[name] == null)
    problems.push(`${name} is on svelte.dev's list but has no entry.`);
for (const name of Object.keys(config.packages))
  if (!listed.includes(name))
    problems.push(`${name} has an entry but isn't on svelte.dev's list.`);

mkdirSync(cache, { recursive: true });
const compiledByName = new Map<string, Compiled>();
const queue = [...listed];
await Promise.all(
  Array.from({ length: 8 }, async () => {
    for (let name = queue.shift(); name != null; name = queue.shift()) {
      try {
        compiledByName.set(name, await compilePackage(name));
      } catch (error) {
        problems.push(`${name} couldn't be checked: ${String(error)}`);
      }
    }
  }),
);
const rendered = renderTests();

const sections: Array<string> = [
  "---\ntitle: Svelte packages\n---",
  readFileSync(path.join(directory, "intro.md"), "utf8").trimEnd(),
];
const shown = new Set<string>();
for (const category of pinned) {
  const names = category.names.filter((name) => !shown.has(name));
  if (names.length === 0) continue;
  const rows = [
    "| Package | Status | Components | Render test | Notes |",
    "| --- | --- | --- | --- | --- |",
  ];
  for (const name of names) {
    shown.add(name);
    const entry = config.packages[name];
    if (entry == null) continue;
    const compiled = compiledByName.get(name) ?? { files: 0, compiled: 0 };
    const passes = rendered.get(name);
    check(name, entry.status, compiled, passes);
    const test = passes == null ? "" : passes ? "Passes" : "Fails";
    rows.push(
      `| [\`${name}\`](https://www.npmjs.com/package/${name}) | ${labels[entry.status]} | ${components(compiled)} | ${test} | ${entry.note} |`,
    );
  }
  sections.push(`## ${category.title}`, rows.join("\n"));
}
writeFileSync(page, `${sections.join("\n\n")}\n`);
execFileSync(path.join(root, "node_modules/.bin/oxfmt"), [page], {
  cwd: root,
  stdio: "inherit",
});

for (const problem of problems) console.warn(problem);
console.warn(
  `Checked ${listed.length} packages. ${problems.length === 0 ? "Every row matches its entry." : `${problems.length} problems.`}`,
);
if (problems.length > 0) process.exitCode = 1;
