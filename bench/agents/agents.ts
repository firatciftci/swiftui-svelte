import { spawn } from "node:child_process";
import { cpSync } from "node:fs";
import type { Framework } from "./frameworks.ts";
import type { Task } from "./tasks.ts";
import { asCount, asRecord } from "./tasks.ts";

export type Tokens = {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
};

export type Turn = {
  sessionId: string | null;
  tokens: Tokens;
  costUsd: number;
  turns: number;
  isError: boolean;
  output: string;
};

type AgentInput = {
  task: Task;
  framework: Framework;
  workspace: string;
  prompt: string;
  sessionId: string | null;
};

export type Agent = {
  name: string;
  model: string | null;
  run: (input: AgentInput) => Promise<Turn>;
};

export function noTokens(): Tokens {
  return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
}

export const fakeAgent: Agent = {
  name: "fake",
  model: null,
  run: async ({ task, framework, workspace }) => {
    cpSync(framework.reference(task), workspace, { recursive: true });
    return {
      sessionId: null,
      tokens: noTokens(),
      costUsd: 0,
      turns: 0,
      isError: false,
      output: "",
    };
  },
};

export type ClaudeOptions = {
  model: string;
  maxTurns: number;
  maxBudgetUsd: number;
  timeoutMinutes: number;
};

const tools = ["Read", "Write", "Edit", "Glob", "Grep"];
const settings = {
  permissions: {
    blockReadsOutsideWorkingDirectories: true,
    blockWritesOutsideWorkingDirectories: true,
  },
};

export function claudeArgs(
  options: ClaudeOptions,
  framework: Framework,
  sessionId: string | null,
): Array<string> {
  const args = [
    "--print",
    "--bare",
    "--output-format",
    "json",
    "--model",
    options.model,
    "--max-turns",
    String(options.maxTurns),
    "--max-budget-usd",
    String(options.maxBudgetUsd),
    "--tools",
    [...tools, "Bash"].join(","),
    "--allowedTools",
    ...tools,
    `Bash(${framework.check})`,
    "--permission-mode",
    "dontAsk",
    "--strict-mcp-config",
    "--settings",
    JSON.stringify(settings),
  ];
  if (sessionId != null) args.push("--resume", sessionId);
  return args;
}

export function readClaudeResult(output: string): Turn {
  const result = asRecord(JSON.parse(output));
  const tokens = noTokens();
  const models = Object.values(asRecord(result.modelUsage));
  if (models.length > 0) {
    for (const model of models) {
      const usage = asRecord(model);
      tokens.input += asCount(usage.inputTokens);
      tokens.output += asCount(usage.outputTokens);
      tokens.cacheRead += asCount(usage.cacheReadInputTokens);
      tokens.cacheWrite += asCount(usage.cacheCreationInputTokens);
    }
  } else {
    const usage = asRecord(result.usage);
    tokens.input = asCount(usage.input_tokens);
    tokens.output = asCount(usage.output_tokens);
    tokens.cacheRead = asCount(usage.cache_read_input_tokens);
    tokens.cacheWrite = asCount(usage.cache_creation_input_tokens);
  }
  return {
    sessionId: typeof result.session_id === "string" ? result.session_id : null,
    tokens,
    costUsd: asCount(result.total_cost_usd),
    turns: asCount(result.num_turns),
    isError: result.is_error === true,
    output,
  };
}

export function claudeAgent(options: ClaudeOptions): Agent {
  return {
    name: "claude",
    model: options.model,
    run: async ({ framework, workspace, prompt, sessionId }) =>
      new Promise((resolve, reject) => {
        const child = spawn(
          "claude",
          claudeArgs(options, framework, sessionId),
          {
            cwd: workspace,
            stdio: ["pipe", "pipe", "pipe"],
            timeout: options.timeoutMinutes * 60_000,
          },
        );
        let stdout = "";
        let stderr = "";
        child.stdout.setEncoding("utf8");
        child.stderr.setEncoding("utf8");
        child.stdout.on("data", (chunk: string) => (stdout += chunk));
        child.stderr.on("data", (chunk: string) => (stderr += chunk));
        child.on("error", reject);
        child.on("close", (code) => {
          try {
            resolve(readClaudeResult(stdout));
          } catch {
            reject(
              new Error(
                `claude exited with ${code ?? "a signal"}: ${stderr.trim()}`,
              ),
            );
          }
        });
        child.stdin.end(prompt);
      }),
  };
}
