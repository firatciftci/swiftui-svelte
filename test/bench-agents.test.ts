import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Agent } from "../bench/agents/agents.ts";
import type { Framework } from "../bench/agents/frameworks.ts";
import type { Results } from "../bench/agents/run.ts";
import {
  claudeArgs,
  fakeAgent,
  noTokens,
  readClaudeResult,
} from "../bench/agents/agents.ts";
import {
  readTestSummary,
  runCheck,
  svelteNative,
} from "../bench/agents/frameworks.ts";
import { runAll } from "../bench/agents/run.ts";
import { fixPrompt, loadTasks, taskPrompt } from "../bench/agents/tasks.ts";

const tasks = loadTasks();
const feed = tasks.find((task) => task.name === "feed");
if (feed == null) throw new Error("The feed spec is missing.");

let out = "";

beforeEach(() => {
  mkdirSync("build", { recursive: true });
  out = mkdtempSync(path.resolve("build/agents-test-"));
});

afterEach(() => {
  rmSync(out, { recursive: true, force: true });
});

function clock(): () => number {
  let time = 0;
  return () => (time += 1000);
}

function checkedOnly(passed: number): Framework {
  const total = 5;
  return {
    ...svelteNative,
    grade: (_task, workspace) =>
      runCheck(workspace, svelteNative.check) ?? {
        isPassed: passed === total,
        passed,
        total,
        failures: [],
        log: "",
      },
  };
}

function read(file: string): Results {
  return JSON.parse(readFileSync(path.join(out, file), "utf8")) as Results;
}

describe("task prompts", () => {
  it("has a task for every reference spec", () => {
    expect(tasks.map((task) => task.name)).toEqual([
      "chat",
      "commerce",
      "dashboard",
      "feed",
      "forms",
      "maps",
      "media",
      "notes",
      "onboarding",
      "settings",
    ]);
  });

  it("gives the spec, the shared conventions, and the framework's instructions", () => {
    for (const task of tasks) {
      const prompt = taskPrompt(task, svelteNative.instructions);
      expect(prompt).toContain(`## Spec: ${task.title}`);
      expect(prompt).toContain("### Acceptance tests");
      expect(prompt).toContain("### Launch contract");
      expect(prompt).toContain("`sh check.sh`");
      expect(prompt).not.toContain("bench/apps");
      expect(prompt).not.toContain("ios-test.sh");
    }
  });

  it("feeds failed tests or the build log back to the agent", () => {
    const failed = fixPrompt(
      {
        isPassed: false,
        passed: 4,
        total: 5,
        failures: [{ test: "testFeed3TogglesALike()", message: "8 != 7" }],
        log: "",
      },
      "sh check.sh",
    );
    expect(failed).toContain("1 of 5 failed");
    expect(failed).toContain("- testFeed3TogglesALike(): 8 != 7");
    const broken = fixPrompt(
      { isPassed: false, passed: 0, total: 0, failures: [], log: "boom" },
      "sh check.sh",
    );
    expect(broken).toContain("didn't build");
    expect(broken).toContain("boom");
  });
});

describe("graders", () => {
  it("reads an xcresult test summary", () => {
    expect(
      readTestSummary({
        result: "Failed",
        totalTestCount: 5,
        passedTests: 4,
        failedTests: 1,
        testFailures: [
          {
            testName: "testFeed3TogglesALike()",
            testIdentifierString: "FeedAcceptanceTests/testFeed3TogglesALike()",
            failureText: 'feed.post.1.likes read "7", not "8"',
          },
        ],
      }),
    ).toEqual({
      isPassed: false,
      passed: 4,
      total: 5,
      failures: [
        {
          test: "FeedAcceptanceTests/testFeed3TogglesALike()",
          message: 'feed.post.1.likes read "7", not "8"',
        },
      ],
      log: "",
    });
    expect(
      readTestSummary({ result: "Passed", totalTestCount: 5, passedTests: 5 })
        .isPassed,
    ).toBe(true);
    expect(
      readTestSummary({ result: "Passed", totalTestCount: 0 }).isPassed,
    ).toBe(false);
  });

  it("records a pass for the reference app built by the fake agent", async () => {
    const results = await runAll({
      out,
      agent: fakeAgent,
      tasks: [feed],
      frameworks: [checkedOnly(5)],
      skipped: [{ framework: "compose", reason: "no Android tests yet" }],
      repeats: 1,
      maxRounds: 3,
      simulator: "",
      now: clock(),
    });
    expect(results.attempts).toMatchObject([
      {
        task: "feed",
        framework: "svelte-native",
        isPassed: true,
        passed: 5,
        total: 5,
        rounds: 1,
        fixRounds: 0,
        tokens: noTokens(),
        error: null,
      },
    ]);
    expect(read("results.json")).toEqual(results);
    const report = readFileSync(path.join(out, "report.md"), "utf8");
    expect(report).toContain("| svelte-native | 1 of 1 | 100% | 0 | 0.0 |");
    expect(report).toContain("| compose | not run: no Android tests yet |");
    expect(
      readFileSync(path.join(out, "feed-svelte-native-1/prompt.md"), "utf8"),
    ).toContain("## Spec: Feed");
  }, 120_000);

  it("counts a fix round when the first build fails", async () => {
    const prompts: Array<string> = [];
    const agent: Agent = {
      name: "flaky",
      model: "test",
      run: async (input) => {
        prompts.push(input.prompt);
        if (prompts.length === 1) {
          writeFileSync(path.join(input.workspace, "App.svelte"), "<p>{</p>\n");
          return {
            sessionId: "session",
            tokens: { input: 10, output: 5, cacheRead: 0, cacheWrite: 0 },
            costUsd: 0.5,
            turns: 3,
            isError: false,
            output: "{}",
          };
        }
        expect(input.sessionId).toBe("session");
        return fakeAgent.run(input);
      },
    };
    const results = await runAll({
      out,
      agent,
      tasks: [feed],
      frameworks: [checkedOnly(5)],
      skipped: [],
      repeats: 1,
      maxRounds: 3,
      simulator: "",
      now: clock(),
    });
    expect(results.attempts).toMatchObject([
      {
        isPassed: true,
        rounds: 2,
        fixRounds: 1,
        turns: 3,
        costUsd: 0.5,
        tokens: { input: 10, output: 5 },
      },
    ]);
    expect(prompts[1]).toContain("didn't build");
    expect(
      JSON.parse(
        readFileSync(
          path.join(out, "feed-svelte-native-1/round-1.grade.json"),
          "utf8",
        ),
      ),
    ).toMatchObject({ isPassed: false, total: 0 });
  }, 120_000);

  it("stops at the round limit and records the failures", async () => {
    const results = await runAll({
      out,
      agent: fakeAgent,
      tasks: [feed],
      frameworks: [checkedOnly(4)],
      skipped: [],
      repeats: 2,
      maxRounds: 2,
      simulator: "",
      now: clock(),
    });
    expect(
      results.attempts.map((attempt) => [
        attempt.repeat,
        attempt.isPassed,
        attempt.rounds,
      ]),
    ).toEqual([
      [1, false, 2],
      [2, false, 2],
    ]);
  }, 240_000);
});

describe("the Claude runner", () => {
  it("runs Claude Code headless, locked to the workspace and the check command", () => {
    const options = {
      model: "opus",
      maxTurns: 80,
      maxBudgetUsd: 5,
      timeoutMinutes: 30,
    };
    const args = claudeArgs(options, svelteNative, null);
    expect(args).toEqual(
      expect.arrayContaining(["--print", "--bare", "--strict-mcp-config"]),
    );
    const flag = (name: string): string | undefined =>
      args[args.indexOf(name) + 1];
    expect(flag("--model")).toBe("opus");
    expect(flag("--max-turns")).toBe("80");
    expect(flag("--max-budget-usd")).toBe("5");
    expect(flag("--permission-mode")).toBe("dontAsk");
    const allowed = args.indexOf("--allowedTools");
    expect(args.slice(allowed + 1, allowed + 8)).toEqual([
      "Read",
      "Write",
      "Edit",
      "Glob",
      "Grep",
      "Bash(sh check.sh)",
      "--permission-mode",
    ]);
    expect(JSON.parse(flag("--settings") ?? "")).toEqual({
      permissions: {
        blockReadsOutsideWorkingDirectories: true,
        blockWritesOutsideWorkingDirectories: true,
      },
    });
    expect(args).not.toContain("--resume");
    expect(claudeArgs(options, svelteNative, "abc").slice(-2)).toEqual([
      "--resume",
      "abc",
    ]);
  });

  it("reads tokens, cost, turns, and the session from the JSON result", () => {
    const output = JSON.stringify({
      type: "result",
      subtype: "success",
      is_error: false,
      num_turns: 12,
      session_id: "abc",
      total_cost_usd: 1.25,
      usage: { input_tokens: 1, output_tokens: 1 },
      modelUsage: {
        "claude-opus": {
          inputTokens: 100,
          outputTokens: 50,
          cacheReadInputTokens: 1000,
          cacheCreationInputTokens: 200,
        },
        "claude-haiku": { inputTokens: 10, outputTokens: 5 },
      },
    });
    expect(readClaudeResult(output)).toEqual({
      sessionId: "abc",
      tokens: { input: 110, output: 55, cacheRead: 1000, cacheWrite: 200 },
      costUsd: 1.25,
      turns: 12,
      isError: false,
      output,
    });
  });
});
