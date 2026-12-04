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
const docs = "documentation/docs";
const pageName = /^(\d+)-(.+)\.md$/;
const sectionName = /^(\d+)-(.+)$/;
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

export function slugify(heading: string): string {
  return heading
    .replaceAll(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replaceAll(/[`*<>]/g, "")
    .replaceAll("...", "")
    .replaceAll(/[^\w$().:'-]/g, "-")
    .replaceAll(/-{2,}/g, "-")
    .replace(/^-/, "")
    .replace(/-$/, "");
}

function title(text: string): string | null {
  const frontmatter = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text)?.[1];
  const value = /^title:(.*)$/m
    .exec(frontmatter ?? "")?.[1]
    ?.trim()
    .replace(/^(["'])(.*)\1$/, "$2");
  return value == null || value === "" ? null : value;
}

function prose(text: string): string {
  return text
    .replace(/^---\n[\s\S]*?\n---(?:\n|$)/, "")
    .replaceAll(/^```.*\n(?:.*\n)*?```/gm, "");
}

function links(text: string): Array<string> {
  const matches = prose(text)
    .replaceAll(/`[^`\n]*`/g, "")
    .matchAll(/\]\(([^)\s]+)\)/g);
  return Array.from(matches, (match) => match[1] ?? "");
}

function anchors(text: string): Set<string> {
  const found = new Set<string>();
  const headings: Array<string> = [];
  const matches = prose(text).matchAll(/^(#{1,6}) (.+)$/gm);
  for (const [, hashes = "", heading = ""] of matches) {
    headings[hashes.length - 1] = slugify(heading.trim());
    headings.length = hashes.length;
    found.add(headings.filter((part) => part !== "").join("-"));
  }
  return found;
}

export function readTree(folder: string): Map<string, string> {
  const files = new Map<string, string>();
  const entries = readdirSync(folder, { recursive: true, withFileTypes: true });
  for (const entry of entries) {
    const file = path.relative(folder, path.join(entry.parentPath, entry.name));
    const parts = file.split(path.sep);
    if (
      entry.isFile() &&
      entry.name.endsWith(".md") &&
      parts.every((part) => !part.startsWith("."))
    )
      files.set(parts.join("/"), readFileSync(path.join(folder, file), "utf8"));
  }
  return files;
}

function folders(files: ReadonlyMap<string, string>): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>([["", new Set()]]);
  for (const file of files.keys()) {
    const parts = file.split("/");
    for (const [index, part] of parts.entries()) {
      const folder = parts.slice(0, index).join("/");
      const entries = found.get(folder) ?? new Set();
      entries.add(part);
      found.set(folder, entries);
    }
  }
  return found;
}

function unique(
  seen: Map<string, string>,
  key: string,
  file: string,
  problem: (other: string) => string,
): Array<string> {
  const other = seen.get(key);
  if (other == null) {
    seen.set(key, file);
    return [];
  }
  return [problem(other)];
}

function checkFolder(
  files: ReadonlyMap<string, string>,
  folder: string,
  entries: ReadonlySet<string>,
  pages: Map<string, string>,
): Array<string> {
  const join = (name: string): string =>
    folder === "" ? name : `${folder}/${name}`;
  const problems: Array<string> = [];
  if (title(files.get(join("index.md")) ?? "") == null)
    problems.push(`${docs}/${join("index.md")}: the section has no title`);
  const prefixes = new Map<string, string>();
  const slugs = new Map<string, string>();
  for (const name of entries) {
    if (name === "index.md") continue;
    const file = join(name);
    const isPage = files.has(file);
    const [, prefix, slug] = (isPage ? pageName : sectionName).exec(name) ?? [];
    if (prefix == null || slug == null) {
      problems.push(
        `${docs}/${file}: the name doesn't start with a number and a dash`,
      );
      continue;
    }
    problems.push(
      ...unique(
        prefixes,
        prefix,
        name,
        (other) => `${docs}/${file}: prefix ${prefix} is also used by ${other}`,
      ),
      ...unique(
        slugs,
        slug,
        name,
        (other) => `${docs}/${file}: slug "${slug}" is also used by ${other}`,
      ),
    );
    if (!isPage) continue;
    if (title(files.get(file) ?? "") == null)
      problems.push(`${docs}/${file}: the frontmatter has no title`);
    if (slugs.get(slug) === name)
      problems.push(
        ...unique(
          pages,
          slug,
          file,
          (other) =>
            `${docs}/${file}: slug "${slug}" is also used by ${docs}/${other}`,
        ),
      );
  }
  return problems;
}

function checkLinks(
  files: ReadonlyMap<string, string>,
  pages: ReadonlyMap<string, string>,
): Array<string> {
  const problems: Array<string> = [];
  for (const [file, text] of files) {
    for (const target of links(text)) {
      if (/^[a-z][\d+.a-z-]*:/i.test(target) || target.startsWith("/"))
        continue;
      const [slug = "", anchor] = target.split("#", 2);
      const linked = slug === "" ? file : pages.get(slug);
      if (linked == null)
        problems.push(`${docs}/${file}: ${target} doesn't name a page`);
      else if (anchor != null && !anchors(files.get(linked) ?? "").has(anchor))
        problems.push(
          `${docs}/${file}: ${target} names a heading that doesn't exist`,
        );
    }
  }
  return problems;
}

export function validateTree(
  files: ReadonlyMap<string, string>,
): Array<string> {
  const pages = new Map<string, string>();
  const problems: Array<string> = [];
  for (const [folder, entries] of folders(files))
    problems.push(...checkFolder(files, folder, entries, pages));
  return [...problems, ...checkLinks(files, pages)];
}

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
    ...Array.from(
      readTree(path.join(root, docs)).keys(),
      (page) => `${docs}/${page}`,
    ),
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
    const targets = links(readFileSync(path.join(root, page), "utf8"));
    for (const target of targets) {
      const [file = ""] = target.split("#", 1);
      let local: string | null = null;
      if (file.startsWith(repository))
        local = path.join(root, file.slice(repository.length));
      else if (
        file !== "" &&
        !/^[a-z]+:/.test(file) &&
        !page.startsWith(`${docs}/`)
      )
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

function check(): void {
  const broken = [
    ...brokenLinks(),
    ...validateTree(readTree(path.join(root, docs))),
  ];
  if (broken.length > 0)
    throw new Error(
      `${broken.length} problems in the docs:\n${broken.join("\n")}`,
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
}

if (import.meta.main) check();
