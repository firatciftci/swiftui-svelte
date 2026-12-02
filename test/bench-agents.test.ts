import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Agent } from "../bench/agents/agents.ts";
import type { Framework } from "../bench/agents/frameworks.ts";
import type { Results } from "../bench/agents/run.ts";
import {
  checkIsolation,
  claudeAgent,
  claudeArgs,
  claudeEnvironment,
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
import {
  chooseTasks,
  fixPrompt,
  loadTasks,
  taskPrompt,
} from "../bench/agents/tasks.ts";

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
    expect(report).toContain(
      "| svelte-native | 1 of 1 | 100% | 0 | 0.0 | 0.0 |",
    );
    expect(report).toContain("| compose | not run: no Android tests yet |");
    expect(
      readFileSync(path.join(out, "feed-svelte-native-1/prompt.md"), "utf8"),
    ).toContain("## Spec: Feed");
  }, 120_000);

  it("counts a fix round when the first build fails", async () => {
    const prompts: Array<string> = [];
    const workspaces = new Set<string>();
    const agent: Agent = {
      name: "flaky",
      model: "test",
      run: async (input) => {
        prompts.push(input.prompt);
        workspaces.add(input.workspace);
        if (prompts.length === 1) {
          writeFileSync(path.join(input.workspace, "App.svelte"), "<p>{</p>\n");
          return {
            sessionId: "session",
            tokens: { input: 10, output: 5, cacheRead: 0, cacheWrite: 0 },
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
        tokens: { input: 10, output: 5 },
      },
    ]);
    expect(prompts[1]).toContain("didn't build");
    expect(workspaces.size).toBe(1);
    for (const workspace of workspaces) {
      expect(workspace.startsWith(os.tmpdir())).toBe(true);
      expect(existsSync(workspace)).toBe(false);
    }
    expect(
      readFileSync(
        path.join(out, "feed-svelte-native-1/workspace/App.svelte"),
        "utf8",
      ),
    ).toBe(
      readFileSync(
        path.join(svelteNative.reference(feed), "App.svelte"),
        "utf8",
      ),
    );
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
  const options = { model: "opus", maxTurns: 80, timeoutMinutes: 30 };
  const token = "stub-subscription-token";
  const parent = {
    PATH: process.env.PATH,
    HOME: "/Users/maintainer",
    CLAUDE_CODE_OAUTH_TOKEN: token,
    ANTHROPIC_BASE_URL: "https://proxy.invalid",
    CLAUDE_CONFIG_DIR: "/Users/maintainer/.claude",
    GITHUB_TOKEN: "unrelated",
  };
  const injected = [
    "CLAUDE_CODE_DISABLE_AUTO_MEMORY",
    "CLAUDE_CODE_DISABLE_CLAUDE_MDS",
    "CLAUDE_CODE_OAUTH_TOKEN",
    "CLAUDE_CODE_SUBPROCESS_ENV_SCRUB",
    "CLAUDE_CONFIG_DIR",
    "DISABLE_AUTOUPDATER",
    "ENABLE_TOOL_SEARCH",
    "HOME",
    "PATH",
  ];

  it("runs Claude Code headless with only the file tools, the check command, and the autofixer", () => {
    const args = claudeArgs(options, svelteNative, null);
    const settings = args[args.indexOf("--settings") + 1] ?? "";
    const mcp = args[args.indexOf("--mcp-config") + 1] ?? "";
    expect(args).toEqual([
      "--print",
      "--output-format",
      "json",
      "--model",
      "opus",
      "--max-turns",
      "80",
      "--setting-sources",
      "user",
      "--settings",
      settings,
      "--strict-mcp-config",
      "--mcp-config",
      mcp,
      "--tools",
      "Read,Write,Edit,Glob,Grep,Bash",
      "--allowedTools",
      "Read",
      "Write",
      "Edit",
      "Glob",
      "Grep",
      "Bash(sh check.sh)",
      "mcp__sveltenative__sveltenative-autofixer",
      "--disallowedTools",
      "Agent,WebSearch,WebFetch,TodoWrite,TaskCreate,TaskGet,TaskList,TaskUpdate,EnterPlanMode,ExitPlanMode,NotebookEdit,Skill,ToolSearch,ListMcpResourcesTool,ReadMcpResourceTool",
      "--permission-mode",
      "dontAsk",
    ]);
    expect(JSON.parse(settings)).toEqual({
      disableAllHooks: true,
      disableClaudeAiConnectors: true,
      syncClaudeAiSkills: false,
      syncClaudeAiPlugins: false,
      permissions: {
        blockReadsOutsideWorkingDirectories: true,
        blockWritesOutsideWorkingDirectories: true,
      },
    });
    const servers = (JSON.parse(mcp) as { mcpServers: Record<string, unknown> })
      .mcpServers;
    expect(Object.keys(servers)).toEqual(["sveltenative"]);
    expect(servers.sveltenative).toMatchObject({
      command: "node",
      args: [
        "--input-type=module",
        "-e",
        expect.stringContaining('run(["mcp"])'),
      ],
    });
    expect(claudeArgs(options, svelteNative, "abc").slice(-2)).toEqual([
      "--resume",
      "abc",
    ]);
  });

  it("passes the subscription token and nothing else from the environment", () => {
    const env = claudeEnvironment(
      { ...parent, LANG: "en_US.UTF-8", ANTHROPIC_API_KEY: "" },
      "/tmp/attempt",
    );
    expect(new Set(Object.keys(env))).toEqual(new Set([...injected, "LANG"]));
    expect(env).toMatchObject({
      HOME: "/tmp/attempt/home",
      CLAUDE_CONFIG_DIR: "/tmp/attempt/config",
      PATH: process.env.PATH,
    });
    expect(env).not.toHaveProperty("ANTHROPIC_API_KEY");
    expect(env).not.toHaveProperty("ANTHROPIC_BASE_URL");
  });

  it("refuses to run with an API credential or without the subscription token", () => {
    expect(() =>
      claudeEnvironment({ ...parent, ANTHROPIC_API_KEY: "key" }, "/tmp/a"),
    ).toThrow(/Both CLAUDE_CODE_OAUTH_TOKEN and ANTHROPIC_API_KEY are set/);
    expect(() =>
      claudeAgent(options, { ...parent, ANTHROPIC_AUTH_TOKEN: "bearer" }),
    ).toThrow(/Unset ANTHROPIC_AUTH_TOKEN/);
    expect(() =>
      claudeAgent(options, { PATH: parent.PATH, ANTHROPIC_API_KEY: "key" }),
    ).toThrow(/claude setup-token/);
  });

  it("refuses a workspace below instructions that Claude Code would read", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "sn-agents-test-"));
    try {
      for (const name of [
        "CLAUDE.md",
        "CLAUDE.local.md",
        "AGENTS.md",
        ".claude",
      ]) {
        const above = path.join(root, `above-${name}`);
        const workspace = path.join(above, "attempt/workspace");
        mkdirSync(workspace, { recursive: true });
        writeFileSync(path.join(above, name), "");
        expect(() => checkIsolation(workspace)).toThrow(name);
      }
      const clean = path.join(root, "clean/workspace");
      mkdirSync(clean, { recursive: true });
      expect(() => checkIsolation(clean)).not.toThrow();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("starts the claude on PATH in the workspace with the scrubbed environment", async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "sn-agents-test-"));
    try {
      const bin = path.join(root, "bin");
      mkdirSync(bin);
      writeFileSync(
        path.join(bin, "claude"),
        [
          "#!/usr/bin/env node",
          'import { readFileSync, writeFileSync } from "node:fs";',
          'import path from "node:path";',
          'const prompt = readFileSync(0, "utf8");',
          'writeFileSync(path.join(process.env.HOME, "call.json"), JSON.stringify({ argv: process.argv.slice(2), names: Object.keys(process.env), cwd: process.cwd(), prompt }));',
          'process.stdout.write(JSON.stringify({ session_id: "stub", num_turns: 2, usage: { input_tokens: 3, output_tokens: 4 } }));',
          "",
        ].join("\n"),
      );
      chmodSync(path.join(bin, "claude"), 0o755);
      const folder = path.join(root, "attempt");
      const workspace = path.join(folder, "workspace");
      mkdirSync(workspace, { recursive: true });
      const agent = claudeAgent(options, {
        ...parent,
        PATH: `${bin}${path.delimiter}${parent.PATH ?? ""}`,
      });
      const turn = await agent.run({
        task: feed,
        framework: svelteNative,
        folder,
        workspace,
        prompt: "Build it.",
        sessionId: null,
      });
      expect(turn).toMatchObject({
        sessionId: "stub",
        turns: 2,
        tokens: { input: 3, output: 4 },
      });
      const recorded = readFileSync(
        path.join(folder, "home/call.json"),
        "utf8",
      );
      expect(recorded).not.toContain(token);
      const call = JSON.parse(recorded) as {
        argv: Array<string>;
        names: Array<string>;
        cwd: string;
        prompt: string;
      };
      expect(call.argv).toEqual(claudeArgs(options, svelteNative, null));
      expect(
        new Set(call.names.filter((name) => !name.startsWith("__CF_"))),
      ).toEqual(new Set(injected));
      expect(call.cwd).toBe(realpathSync(workspace));
      expect(call.prompt).toBe("Build it.");
      expect(readdirSync(path.join(folder, "config"))).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("reads tokens, turns, and the session from the JSON result", () => {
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
      turns: 12,
      isError: false,
      output,
    });
  });
});

describe("choosing tasks", () => {
  it("runs one pilot task for a real agent unless --tasks says otherwise", () => {
    expect(
      chooseTasks(undefined, true, tasks).map((task) => task.name),
    ).toEqual(["feed"]);
    expect(chooseTasks("all", true, tasks)).toEqual(tasks);
    expect(
      chooseTasks("notes, chat", true, tasks).map((task) => task.name),
    ).toEqual(["chat", "notes"]);
    expect(chooseTasks(undefined, false, tasks)).toEqual(tasks);
    expect(() => chooseTasks("nope", false, tasks)).toThrow(
      "Unknown task nope",
    );
  });
});
