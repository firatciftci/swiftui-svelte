import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Agent, Tokens } from "./agents.ts";
import type { Framework } from "./frameworks.ts";
import type { Failure, Grade, Task } from "./tasks.ts";
import { noTokens } from "./agents.ts";
import { fixPrompt, taskPrompt } from "./tasks.ts";

type Attempt = {
  task: string;
  framework: string;
  repeat: number;
  isPassed: boolean;
  passed: number;
  total: number;
  rounds: number;
  fixRounds: number;
  turns: number;
  tokens: Tokens;
  costUsd: number;
  agentMs: number;
  gradeMs: number;
  wallMs: number;
  failures: Array<Failure>;
  error: string | null;
};

export type Results = {
  startedAt: string;
  agent: string;
  model: string | null;
  maxRounds: number;
  attempts: Array<Attempt>;
  skipped: Array<{ framework: string; reason: string }>;
};

export type RunOptions = {
  out: string;
  agent: Agent;
  tasks: Array<Task>;
  frameworks: Array<Framework>;
  skipped: Results["skipped"];
  repeats: number;
  maxRounds: number;
  simulator: string;
  now?: () => number;
  log?: (line: string) => void;
};

function addTokens(total: Tokens, more: Tokens): void {
  total.input += more.input;
  total.output += more.output;
  total.cacheRead += more.cacheRead;
  total.cacheWrite += more.cacheWrite;
}

function totalTokens(tokens: Tokens): number {
  return tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite;
}

async function runAttempt(
  task: Task,
  framework: Framework,
  repeat: number,
  options: RunOptions,
): Promise<Attempt> {
  const now = options.now ?? Date.now;
  const folder = path.join(
    options.out,
    `${task.name}-${framework.name}-${repeat}`,
  );
  const workspace = path.join(folder, "workspace");
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(workspace, { recursive: true });
  framework.scaffold(task, workspace, folder);
  spawnSync("git", ["init", "--quiet"], { cwd: workspace });
  const prompt = taskPrompt(task, framework.instructions);
  writeFileSync(path.join(folder, "prompt.md"), `${prompt}\n`);

  const attempt: Attempt = {
    task: task.name,
    framework: framework.name,
    repeat,
    isPassed: false,
    passed: 0,
    total: 0,
    rounds: 0,
    fixRounds: 0,
    turns: 0,
    tokens: noTokens(),
    costUsd: 0,
    agentMs: 0,
    gradeMs: 0,
    wallMs: 0,
    failures: [],
    error: null,
  };
  const started = now();
  let sessionId: string | null = null;
  let grade: Grade | null = null;
  while (attempt.rounds < options.maxRounds && grade?.isPassed !== true) {
    attempt.rounds += 1;
    const round = attempt.rounds;
    const agentStarted = now();
    try {
      const turn = await options.agent.run({
        task,
        framework,
        workspace,
        prompt: grade == null ? prompt : fixPrompt(grade, framework.check),
        sessionId,
      });
      sessionId = turn.sessionId ?? sessionId;
      attempt.turns += turn.turns;
      attempt.costUsd += turn.costUsd;
      addTokens(attempt.tokens, turn.tokens);
      if (turn.output !== "")
        writeFileSync(
          path.join(folder, `round-${round}.agent.json`),
          turn.output,
        );
    } catch (error) {
      attempt.error = error instanceof Error ? error.message : String(error);
      break;
    } finally {
      attempt.agentMs += now() - agentStarted;
    }
    const gradeStarted = now();
    grade = framework.grade(task, workspace, {
      attempt: folder,
      round,
      simulator: options.simulator,
    });
    attempt.gradeMs += now() - gradeStarted;
    writeFileSync(
      path.join(folder, `round-${round}.grade.json`),
      `${JSON.stringify(grade, null, 2)}\n`,
    );
  }
  attempt.wallMs = now() - started;
  attempt.fixRounds = Math.max(0, attempt.rounds - 1);
  if (grade != null) {
    attempt.isPassed = grade.isPassed;
    attempt.passed = grade.passed;
    attempt.total = grade.total;
    attempt.failures = grade.failures;
  }
  return attempt;
}

function writeResults(out: string, results: Results): void {
  writeFileSync(
    path.join(out, "results.json"),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  writeFileSync(path.join(out, "report.md"), report(results));
}

export async function runAll(options: RunOptions): Promise<Results> {
  mkdirSync(options.out, { recursive: true });
  const results: Results = {
    startedAt: new Date((options.now ?? Date.now)()).toISOString(),
    agent: options.agent.name,
    model: options.agent.model,
    maxRounds: options.maxRounds,
    attempts: [],
    skipped: options.skipped,
  };
  const repeats = Array.from(
    { length: options.repeats },
    (_, index) => index + 1,
  );
  for (const repeat of repeats) {
    for (const task of options.tasks) {
      for (const framework of options.frameworks) {
        options.log?.(`${task.name} with ${framework.label}, run ${repeat}`);
        const attempt = await runAttempt(task, framework, repeat, options);
        results.attempts.push(attempt);
        writeResults(options.out, results);
        options.log?.(
          `  ${attempt.isPassed ? "passed" : "failed"}: ${attempt.passed} of ${attempt.total} tests in ${attempt.rounds} rounds${attempt.error == null ? "" : ` (${attempt.error})`}`,
        );
      }
    }
  }
  writeResults(options.out, results);
  return results;
}

function mean(values: Array<number>): number {
  let sum = 0;
  for (const value of values) sum += value;
  return values.length === 0 ? 0 : sum / values.length;
}

export function report(results: Results): string {
  const lines = [
    `# Agent runs: ${results.agent}${results.model == null ? "" : ` with ${results.model}`}`,
    "",
    `Started ${results.startedAt}, with up to ${results.maxRounds} rounds per task.`,
    "",
    "| Framework | Passed | Pass rate | Tokens per task | Fix rounds per task | Minutes per task | Cost |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];
  const names = new Set(results.attempts.map((attempt) => attempt.framework));
  for (const name of names) {
    const attempts = results.attempts.filter(
      (attempt) => attempt.framework === name,
    );
    const passed = attempts.filter((attempt) => attempt.isPassed).length;
    let cost = 0;
    for (const attempt of attempts) cost += attempt.costUsd;
    lines.push(
      `| ${name} | ${passed} of ${attempts.length} | ${Math.round((passed / attempts.length) * 100)}% | ${Math.round(mean(attempts.map((attempt) => totalTokens(attempt.tokens))))} | ${mean(attempts.map((attempt) => attempt.fixRounds)).toFixed(1)} | ${(mean(attempts.map((attempt) => attempt.wallMs)) / 60_000).toFixed(1)} | $${cost.toFixed(2)} |`,
    );
  }
  for (const skipped of results.skipped)
    lines.push(
      `| ${skipped.framework} | not run: ${skipped.reason} | | | | | |`,
    );
  lines.push(
    "",
    "| Task | Framework | Run | Tests | Rounds | Tokens | Minutes |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: |",
  );
  for (const attempt of results.attempts)
    lines.push(
      `| ${attempt.task} | ${attempt.framework} | ${attempt.repeat} | ${attempt.passed} of ${attempt.total} | ${attempt.rounds} | ${totalTokens(attempt.tokens)} | ${(attempt.wallMs / 60_000).toFixed(1)} |`,
    );
  return `${lines.join("\n")}\n`;
}
