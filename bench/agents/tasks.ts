import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export const benchRoot = path.resolve(import.meta.dirname, "..");
const specs = path.join(benchRoot, "specs");
const conventions = ["Identifiers", "Reading values", "Launch contract"];

export type Task = { name: string; title: string; spec: string };

export type Failure = { test: string; message: string };

export type Grade = {
  isPassed: boolean;
  passed: number;
  total: number;
  failures: Array<Failure>;
  log: string;
};

export function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value != null
    ? (value as Record<string, unknown>)
    : {};
}

export function asCount(value: unknown): number {
  return typeof value === "number" ? value : 0;
}

export function loadTasks(): Array<Task> {
  const tasks: Array<Task> = [];
  const files = readdirSync(specs).toSorted((a, b) => a.localeCompare(b, "en"));
  for (const file of files) {
    if (file === "README.md" || !file.endsWith(".md")) continue;
    const spec = readFileSync(path.join(specs, file), "utf8").trim();
    const title = /^# (.+)$/m.exec(spec)?.[1] ?? file;
    tasks.push({ name: file.slice(0, -3), title, spec });
  }
  return tasks;
}

export const pilotTask = "feed";

export function chooseTasks(
  value: string | undefined,
  isPilot: boolean,
  all: Array<Task>,
): Array<Task> {
  if (value === "all" || (value == null && !isPilot)) return all;
  const names = (value ?? pilotTask).split(",").map((name) => name.trim());
  for (const name of names)
    if (all.every((task) => task.name !== name))
      throw new Error(
        `Unknown task ${name}; choose all or from ${all.map((task) => task.name).join(", ")}.`,
      );
  return all.filter((task) => names.includes(task.name));
}

function sections(markdown: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const part of markdown.split(/^## /m).slice(1)) {
    const newline = part.indexOf("\n");
    found.set(part.slice(0, newline).trim(), part.slice(newline + 1).trim());
  }
  return found;
}

export function taskPrompt(task: Task, instructions: string): string {
  const readme = sections(readFileSync(path.join(specs, "README.md"), "utf8"));
  const shared = Array.from(
    conventions,
    (name) => `### ${name}\n\n${readme.get(name) ?? ""}`,
  );
  const spec = task.spec.replace(/^# .+\n+/, "").replaceAll(/^## /gm, "### ");
  return [
    `Build the ${task.title} app that the spec below describes.`,
    instructions,
    "Acceptance tests that you can't see or run will grade the app through the accessibility identifiers that the spec names, so spell every identifier exactly as the spec does and put it on the element that the spec says a test taps or reads. When you're done, the app should pass every acceptance test in the spec.",
    "## Conventions for every reference app",
    ...shared,
    `## Spec: ${task.title}`,
    spec,
  ].join("\n\n");
}

export function fixPrompt(grade: Grade, check: string): string {
  const lines =
    grade.total === 0
      ? [
          "The app didn't build or launch, so no acceptance test ran. The end of the log:",
          "```",
          grade.log,
          "```",
        ]
      : [
          `The acceptance tests ran on the app, and ${grade.total - grade.passed} of ${grade.total} failed:`,
          ...grade.failures.map(
            (failure) => `- ${failure.test}: ${failure.message}`,
          ),
        ];
  return [
    ...lines,
    "",
    `Fix the app so that every acceptance test in the spec passes, and run \`${check}\` again before you finish.`,
  ].join("\n");
}
