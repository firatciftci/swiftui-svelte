import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { cache, tests } from "../test/svelte/download.ts";

type Expected = {
  reasons: Record<string, { reason: string; issue?: number; doc?: string }>;
  failures: Record<string, Record<string, string>>;
};
type Report = {
  testResults: Array<{
    name: string;
    assertionResults: Array<{
      title: string;
      status: string;
      failureMessages: Array<string>;
    }>;
  }>;
};
type Rule = { reason: string; message?: RegExp; source?: RegExp };

const root = path.resolve(import.meta.dirname, "..");
const file = path.join(root, "test/svelte/expected.json");
const output = path.join(cache, "report.json");

const rules: Array<Rule> = [
  {
    reason: "legacy-syntax",
    message: /is Svelte 4 syntax|turns off runes mode/,
  },
  {
    reason: "transition-styles",
    message:
      /reads getComputedStyle|has no native equivalent|animate:flip needs an element/,
  },
  {
    reason: "dom-only-elements",
    message:
      /<svelte:(?:document|body)> needs the DOM|<svelte:window> supports|`<svelte:(?:document|body|window|head)>` is not compatible/,
  },
  {
    reason: "contenteditable",
    message: /not bind:(?:innerHTML|textContent|innerText)\./,
  },
  {
    reason: "controls",
    message:
      /has no bindable attributes|supports bind:|`bind:` is not compatible/,
  },
  {
    reason: "raw-snippets",
    message: /snippet_renderer_mismatch|invalid_snippet_in_custom_renderer/,
  },
  {
    reason: "dom-globals",
    message:
      /(?:document|customElements|HTMLElement|HTMLInputElement|SVGElement|MutationObserver|getComputedStyle) is not defined/,
  },
  { reason: "head", source: /<svelte:head/ },
  { reason: "unknown-attributes", message: /doesn't have an attribute named/ },
  { reason: "harness-output", message: /\/_output\/client\// },
  { reason: "events", source: /on\w+capture=|\|capture/ },
  { reason: "class", message: /differs from the DOM only in class\./ },
  {
    reason: "style",
    message: /differs from the DOM only in (?:class and )?style\./,
  },
  {
    reason: "whitespace",
    message: /differs from the DOM only in (?:class and )?whitespace\./,
  },
  {
    reason: "dom-nodes",
    message:
      /addEventListener is not a function|\.(?:focus|click|getBoundingClientRect) is not a function/,
  },
  { reason: "contenteditable", source: /contenteditable/ },
  { reason: "harness-focus", source: /autofocus|bind:focused|\.focus\(\)/ },
  {
    reason: "controls",
    source:
      /bind:(?:value|checked|group|files|indeterminate|innerHTML|textContent|innerText|open)|contenteditable|<(?:input|select|textarea|form)\b/,
  },
  { reason: "dom-nodes", source: /use:|\{@attach|bind:this/ },
  { reason: "html-tag", source: /\{@html/ },
  { reason: "transition-styles", source: /\s(?:transition|in|out):[\w$]/ },
];

function source(suite: string, sample: string): string {
  const directory = path.join(tests, suite, "samples", sample);
  const texts: Array<string> = [];
  const walk = (folder: string): void => {
    const entries = readdirSync(folder, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".svelte"))
        texts.push(readFileSync(full, "utf8"));
    }
  };
  walk(directory);
  return texts.join("\n");
}

function classify(
  suite: string,
  sample: string,
  message: string,
): string | undefined {
  const text = source(suite, sample);
  return rules.find(
    (rule) =>
      (rule.message == null || rule.message.test(message)) &&
      (rule.source == null || rule.source.test(text)),
  )?.reason;
}

const run = spawnSync(
  path.join(root, "node_modules/.bin/vitest"),
  [
    "run",
    "--config",
    "vitest.svelte.config.ts",
    "--reporter=dot",
    "--reporter=json",
    `--outputFile.json=${output}`,
  ],
  { cwd: root, stdio: "inherit" },
);
if (run.error != null) throw run.error;

const expected = JSON.parse(readFileSync(file, "utf8")) as Expected;
const report = JSON.parse(readFileSync(output, "utf8")) as Report;
const unmatched: Array<string> = [];
const counts = new Map<string, { passed: number; failing: number }>();

for (const result of report.testResults) {
  const suite = /(runtime-[a-z]+)\.spec\.ts$/.exec(result.name)?.[1];
  if (suite == null) continue;
  const failures = (expected.failures[suite] ??= {});
  const count = { passed: 0, failing: 0 };
  for (const test of result.assertionResults) {
    if (test.status !== "passed" && test.status !== "failed") continue;
    if (test.title.startsWith("lists only samples")) continue;
    const listed = /^(.+) \[([\w-]+)\]$/.exec(test.title);
    const sample = listed?.[1] ?? test.title;
    const isFailing =
      listed == null ? test.status === "failed" : test.status === "passed";
    if (!isFailing) {
      count.passed++;
      Reflect.deleteProperty(failures, sample);
      continue;
    }
    count.failing++;
    if (failures[sample] != null) continue;
    const message = test.failureMessages[0] ?? "";
    const reason = classify(suite, sample, message);
    if (reason == null)
      unmatched.push(`${suite}/${sample}: ${message.split("\n", 1)[0]}`);
    else failures[sample] = reason;
  }
  expected.failures[suite] = Object.fromEntries(
    Object.entries(failures).toSorted(([a], [b]) => (a < b ? -1 : 1)),
  );
  counts.set(suite, count);
}

writeFileSync(file, `${JSON.stringify(expected, null, 2)}\n`);
for (const [suite, { passed, failing }] of counts)
  process.stdout.write(`${suite}: ${passed} pass, ${failing} fail\n`);
if (unmatched.length > 0) {
  process.stderr.write(
    `These samples fail for a reason no rule matches. Fix them, or list them in test/svelte/expected.json with a reason:\n${unmatched.join("\n")}\n`,
  );
  process.exitCode = 1;
}
