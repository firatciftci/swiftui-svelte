import { readFileSync } from "node:fs";
import process from "node:process";

type TestNode = {
  name: string;
  nodeType: string;
  nodeIdentifier?: string;
  result?: string;
  children?: Array<TestNode>;
};

export type TestResults = { total: number; failed: Array<string> };

const accepted = new Set(["Passed", "Skipped", "Expected Failure"]);

function collect(nodes: Array<TestNode>, summary: TestResults) {
  for (const node of nodes) {
    if (node.nodeType === "Test Case") {
      summary.total += 1;
      if (!accepted.has(node.result ?? ""))
        summary.failed.push(node.nodeIdentifier ?? node.name);
    }
    collect(node.children ?? [], summary);
  }
}

export function summarize(results: { testNodes?: Array<TestNode> }) {
  const summary: TestResults = { total: 0, failed: [] };
  collect(results.testNodes ?? [], summary);
  return summary;
}

if (process.argv[1] === import.meta.filename) {
  const results = JSON.parse(
    readFileSync(process.argv[2] ?? 0, "utf8"),
  ) as Parameters<typeof summarize>[0];
  const summary = summarize(results);
  if (summary.total === 0) {
    process.stderr.write("No UI tests ran.\n");
    process.exitCode = 1;
  } else if (summary.failed.length > 0) {
    process.stderr.write(
      `${summary.failed.length} of ${summary.total} UI tests failed:\n${summary.failed.map((name) => `  ${name}\n`).join("")}`,
    );
    process.exitCode = 1;
  } else process.stdout.write(`${summary.total} UI tests passed.\n`);
}
