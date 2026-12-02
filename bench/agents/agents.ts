import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Framework } from "./frameworks.ts";
import type { Task } from "./tasks.ts";
import { asCount, asRecord, benchRoot } from "./tasks.ts";

export type Tokens = {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
};

export type Turn = {
  sessionId: string | null;
  tokens: Tokens;
  turns: number;
  isError: boolean;
  output: string;
};

type AgentInput = {
  task: Task;
  framework: Framework;
  folder: string;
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
      turns: 0,
      isError: false,
      output: "",
    };
  },
};

export type ClaudeOptions = {
  model: string;
  maxTurns: number;
  timeoutMinutes: number;
};

const fileTools = ["Read", "Write", "Edit", "Glob", "Grep"];
const autofixer = "mcp__sveltenative__sveltenative-autofixer";
const deniedTools = [
  "Agent",
  "WebSearch",
  "WebFetch",
  "TodoWrite",
  "TaskCreate",
  "TaskGet",
  "TaskList",
  "TaskUpdate",
  "EnterPlanMode",
  "ExitPlanMode",
  "NotebookEdit",
  "Skill",
  "ToolSearch",
  "ListMcpResourcesTool",
  "ReadMcpResourceTool",
];
const settings = {
  disableAllHooks: true,
  disableClaudeAiConnectors: true,
  syncClaudeAiSkills: false,
  syncClaudeAiPlugins: false,
  permissions: {
    blockReadsOutsideWorkingDirectories: true,
    blockWritesOutsideWorkingDirectories: true,
  },
};
const createScript = pathToFileURL(path.join(benchRoot, "../src/create.ts"));
const mcpConfig = {
  mcpServers: {
    sveltenative: {
      command: "node",
      args: [
        "--input-type=module",
        "-e",
        `import { run } from ${JSON.stringify(createScript.href)};\nawait run(["mcp"]);`,
      ],
    },
  },
};

export function claudeArgs(
  options: ClaudeOptions,
  framework: Framework,
  sessionId: string | null,
): Array<string> {
  const args = [
    "--print",
    "--output-format",
    "json",
    "--model",
    options.model,
    "--max-turns",
    String(options.maxTurns),
    "--setting-sources",
    "user",
    "--settings",
    JSON.stringify(settings),
    "--strict-mcp-config",
    "--mcp-config",
    JSON.stringify(mcpConfig),
    "--tools",
    [...fileTools, "Bash"].join(","),
    "--allowedTools",
    ...fileTools,
    `Bash(${framework.check})`,
    autofixer,
    "--disallowedTools",
    deniedTools.join(","),
    "--permission-mode",
    "dontAsk",
  ];
  if (sessionId != null) args.push("--resume", sessionId);
  return args;
}

const subscriptionToken = "CLAUDE_CODE_OAUTH_TOKEN";
const apiCredentials = ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN"];
const passedThrough = ["PATH", "TMPDIR", "LANG", "USER"];

function isSet(environment: NodeJS.ProcessEnv, name: string): boolean {
  return (environment[name] ?? "") !== "";
}

function checkCredentials(environment: NodeJS.ProcessEnv): void {
  const present = apiCredentials.filter((name) => isSet(environment, name));
  if (present.length > 0 && isSet(environment, subscriptionToken))
    throw new Error(
      `Both ${subscriptionToken} and ${present.join(" and ")} are set. Unset ${present.join(" and ")} so that the run can only use your Claude subscription.`,
    );
  if (!isSet(environment, subscriptionToken))
    throw new Error(
      `Set ${subscriptionToken} to the token that \`claude setup-token\` prints, so that the run uses your Claude subscription.`,
    );
}

export function claudeEnvironment(
  environment: NodeJS.ProcessEnv,
  folder: string,
): Record<string, string> {
  checkCredentials(environment);
  const child: Record<string, string> = {};
  for (const name of [...passedThrough, subscriptionToken]) {
    const value = environment[name];
    if (value != null) child[name] = value;
  }
  return {
    ...child,
    HOME: path.join(folder, "home"),
    CLAUDE_CONFIG_DIR: path.join(folder, "config"),
    CLAUDE_CODE_DISABLE_CLAUDE_MDS: "1",
    CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
    CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1",
    DISABLE_AUTOUPDATER: "1",
    ENABLE_TOOL_SEARCH: "false",
  };
}

const instructionFiles = [
  "CLAUDE.md",
  "CLAUDE.local.md",
  "AGENTS.md",
  ".claude",
];

export function checkIsolation(workspace: string): void {
  const folders = new Set<string>();
  for (const start of [workspace, realpathSync(workspace)]) {
    let current = path.dirname(start);
    folders.add(current);
    while (path.dirname(current) !== current) {
      current = path.dirname(current);
      folders.add(current);
    }
  }
  for (const folder of folders)
    for (const name of instructionFiles)
      if (existsSync(path.join(folder, name)))
        throw new Error(
          `${path.join(folder, name)} is above the workspace ${workspace}, and Claude Code would read it. Move the run somewhere without one, such as with TMPDIR.`,
        );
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
    turns: asCount(result.num_turns),
    isError: result.is_error === true,
    output,
  };
}

export function claudeAgent(
  options: ClaudeOptions,
  environment: NodeJS.ProcessEnv,
): Agent {
  checkCredentials(environment);
  return {
    name: "claude",
    model: options.model,
    run: async ({ framework, folder, workspace, prompt, sessionId }) => {
      checkIsolation(workspace);
      const env = claudeEnvironment(environment, folder);
      for (const name of ["home", "config"])
        mkdirSync(path.join(folder, name), { recursive: true });
      return new Promise((resolve, reject) => {
        const child = spawn(
          "claude",
          claudeArgs(options, framework, sessionId),
          {
            cwd: workspace,
            env,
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
      });
    },
  };
}
