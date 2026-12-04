import { spawnSync } from "node:child_process";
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

const root = path.join(import.meta.dirname, "..");
const out = path.join(root, ".sveltenative", "docs");
const extensions: Record<string, string> = {
  svelte: "svelte",
  ts: "ts",
  typescript: "ts",
  js: "js",
};
const fragmentCodes = new Set([2304, 2552, 7006, 7031, 18_004]);

type Snippet = { page: string; line: number };
type Diagnostic = {
  type: string;
  filename: string;
  start: { line: number };
  code?: number;
  message: string;
};

function markdown(folder: string): Array<string> {
  return readdirSync(path.join(root, folder))
    .filter((name) => name.endsWith(".md"))
    .map((name) => `${folder}/${name}`);
}

function pages(): Array<string> {
  const packages = readdirSync(path.join(root, "packages"), {
    withFileTypes: true,
  })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `packages/${entry.name}/README.md`)
    .filter((page) => existsSync(path.join(root, page)));
  return [
    "README.md",
    ...markdown("docs"),
    ...markdown("contributing"),
    ...packages,
  ];
}

function brokenLinks(): Array<string> {
  const repository = "https://github.com/sveltenative/sveltenative/blob/main/";
  const broken: Array<string> = [];
  const tracked = spawnSync(
    "git",
    ["ls-files", "--", "*.md", ":!test/svelte", ":!test/web/wpt"],
    { cwd: root, encoding: "utf8" },
  ).stdout;
  for (const page of tracked.split("\n")) {
    if (page === "" || !existsSync(path.join(root, page))) continue;
    const text = readFileSync(path.join(root, page), "utf8");
    for (const [, target = ""] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      const [file = ""] = target.split("#", 1);
      let local: string | null = null;
      if (file.startsWith(repository))
        local = path.join(root, file.slice(repository.length));
      else if (file !== "" && !/^[a-z]+:/.test(file))
        local = path.resolve(root, path.dirname(page), file);
      if (local != null && !existsSync(local))
        broken.push(`${page}: ${target}`);
    }
  }
  return broken;
}

function extract(): Map<string, Snippet> {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const snippets = new Map<string, Snippet>();
  for (const page of pages()) {
    const text = readFileSync(path.join(root, page), "utf8");
    let index = 0;
    for (const match of text.matchAll(
      /(<!-- fragment -->\n\n?)?^```(svelte|ts|typescript|js)\n([\s\S]*?)^```/gm,
    )) {
      index += 1;
      if (match[1] != null) continue;
      const extension = extensions[match[2] ?? ""] ?? "ts";
      const source = match[3] ?? "";
      const name = `${page.replaceAll(/\W/g, "-")}-${index}.${extension}`;
      const isModule =
        extension !== "svelte" && !source.includes(`declare module "*`);
      writeFileSync(
        path.join(out, name),
        isModule ? `${source}\nexport {};\n` : source,
      );
      snippets.set(name, {
        page,
        line: text.slice(0, match.index).split("\n").length + 1,
      });
    }
  }
  writeFileSync(
    path.join(out, "tsconfig.json"),
    JSON.stringify({
      extends: "../../tsconfig.json",
      svelteOptions: { namespace: "svelteNative" },
      include: [".", "../../src/globals.d.ts", "../types"],
      exclude: [],
    }),
  );
  writeFileSync(
    path.join(out, "vite.d.ts"),
    '/// <reference types="vite" />\n',
  );
  writeFileSync(
    path.join(out, "svelte.config.js"),
    `import { svelteNativePreprocess } from "../../src/preprocess.ts";

export default {
  preprocess: [svelteNativePreprocess()],
  compilerOptions: {
    experimental: { async: true, customRenderer: "@sveltenative/swiftui/renderer" },
  },
};
`,
  );
  return snippets;
}

function isFragment(diagnostic: Diagnostic): boolean {
  if (diagnostic.code != null && fragmentCodes.has(diagnostic.code))
    return true;
  const module =
    /^Cannot find module (?:or type declarations for side-effect import of )?'([^']+)'/.exec(
      diagnostic.message,
    )?.[1];
  if (module == null) return false;
  if (/^[.$#]/.test(module)) return true;
  const name = module
    .split("/")
    .slice(0, module.startsWith("@") ? 2 : 1)
    .join("/");
  return (
    !name.startsWith("@sveltenative/") &&
    !existsSync(path.join(root, "node_modules", name))
  );
}

const broken = brokenLinks();
if (broken.length > 0)
  throw new Error(
    `${broken.length} doc links point at missing files:\n${broken.join("\n")}`,
  );
const snippets = extract();
const result = spawnSync(
  path.join(root, "node_modules", ".bin", "svelte-check"),
  [
    "--workspace",
    out,
    "--tsconfig",
    "./tsconfig.json",
    "--output",
    "machine-verbose",
    "--threshold",
    "error",
  ],
  { encoding: "utf8" },
);
const problems: Array<string> = [];
for (const line of result.stdout.split("\n")) {
  const json = line.slice(line.indexOf(" ") + 1);
  if (!json.startsWith("{")) continue;
  const diagnostic = JSON.parse(json) as Diagnostic;
  if (diagnostic.type !== "ERROR" || isFragment(diagnostic)) continue;
  const snippet = snippets.get(path.basename(diagnostic.filename));
  const where =
    snippet == null
      ? diagnostic.filename
      : `${snippet.page}:${snippet.line + diagnostic.start.line}`;
  problems.push(`${where}: ${diagnostic.message.split("\n", 1)[0] ?? ""}`);
}
if (
  result.status !== 0 &&
  problems.length === 0 &&
  !result.stdout.includes("COMPLETED")
) {
  throw new Error(`svelte-check failed:\n${result.stdout}${result.stderr}`);
}
if (problems.length > 0)
  throw new Error(
    `${problems.length} doc snippets don't type-check:\n${problems.join("\n")}`,
  );
process.stdout.write(`Type-checked ${snippets.size} doc snippets.\n`);
