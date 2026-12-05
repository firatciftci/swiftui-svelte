import type { Readable, Writable } from "node:stream";
import process from "node:process";
import { createInterface } from "node:readline";
import type { AutofixInput } from "./autofix.ts";
import { autofix } from "./autofix.ts";
import { createSession } from "./devtools/session.ts";
import { devtoolsTools } from "./devtools/tools.ts";

type Message = {
  jsonrpc?: unknown;
  id?: string | number | null;
  method?: unknown;
  params?: unknown;
};

export type Content =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mimeType: "image/png" };

export type ToolResult = {
  content: Array<Content>;
  structuredContent?: unknown;
  isError?: boolean;
};

export type Tool = {
  name: string;
  title?: string;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  run: (args: unknown) => Promise<ToolResult>;
};

const autofixerName = "sveltenative-autofixer";

const resultSchema = {
  type: "object",
  properties: {
    issues: { type: "array", items: { type: "string" } },
    suggestions: { type: "array", items: { type: "string" } },
    require_another_tool_call_after_fixing: { type: "boolean" },
  },
  required: ["issues", "suggestions", "require_another_tool_call_after_fixing"],
};

const autofixerTool = {
  name: autofixerName,
  title: "Svelte Native autofixer",
  description:
    "Checks a Svelte component or module in a Svelte Native app and returns issues and suggestions to fix. Use it instead of svelte-autofixer for files in a Svelte Native app: it runs the app's svelte.config.js preprocessors (so bind: on native elements compiles), compiles with the app's compilerOptions, runs Svelte's own autofixer checks when @sveltejs/mcp is installed, runs the app's ESLint config, and checks element names, attributes, and attribute values against Svelte Native's elements. Lines and columns are 1-based and point into the original file. Call it again after fixing until require_another_tool_call_after_fixing is false.",
  inputSchema: {
    type: "object",
    properties: {
      code: {
        type: "string",
        description:
          "The source of the component or module, or a path to its file. Prefer the path: it lets the check find the app's svelte.config.js and ESLint config.",
      },
      desired_svelte_version: {
        type: ["string", "number"],
        description:
          "The Svelte version the app uses, such as 5.60.0. Defaults to the installed version.",
      },
      async: {
        type: "boolean",
        description:
          "Whether the code uses await in the markup or at the top level of the script.",
      },
      filename: {
        type: "string",
        description:
          "The file name, such as App.svelte or counter.svelte.ts, when code is source text. It decides whether the code is a component or a module.",
      },
    },
    required: ["code"],
  },
  outputSchema: resultSchema,
};

function field(value: unknown, name: string): unknown {
  return typeof value === "object" && value != null
    ? (Reflect.get(value, name) as unknown)
    : undefined;
}

function isOptional(value: unknown, types: Array<string>): boolean {
  return value == null || types.includes(typeof value);
}

function isInput(value: unknown): value is AutofixInput {
  return (
    typeof field(value, "code") === "string" &&
    isOptional(field(value, "async"), ["boolean"]) &&
    isOptional(field(value, "filename"), ["string"]) &&
    isOptional(field(value, "desired_svelte_version"), ["string", "number"])
  );
}

function failed(text: string): ToolResult {
  return { content: [{ type: "text", text }], isError: true };
}

function autofixer(cwd: string): Tool {
  return {
    ...autofixerTool,
    run: async (input) => {
      if (!isInput(input))
        return failed(
          "Pass code as a string, and async, filename, and desired_svelte_version only with their documented types.",
        );
      const result = await autofix(input, cwd);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
        structuredContent: result,
      };
    },
  };
}

const instructions = `Call ${autofixerName} on every Svelte component or module you write or change in this Svelte Native app, and fix what it reports until require_another_tool_call_after_fixing is false. While the app runs with sveltenative ios, the other tools inspect and drive it: start with tree or find, act with tap, type_text, press_key, scroll, or swipe, and check the result with find, layout, or screenshot. Use run_steps to prove a screen works and record_start to keep a run you can replay. Pause the clock before a screenshot you compare.`;

async function answer(
  message: Message,
  version: string,
  tools: Array<Tool>,
): Promise<{ result: unknown } | { error: { code: number; message: string } }> {
  switch (message.method) {
    case "initialize": {
      const requested = field(message.params, "protocolVersion");
      return {
        result: {
          protocolVersion:
            typeof requested === "string" ? requested : "2025-06-18",
          capabilities: { tools: {} },
          serverInfo: { name: "sveltenative", version },
          instructions,
        },
      };
    }
    case "ping": {
      return { result: {} };
    }
    case "tools/list": {
      return {
        result: {
          tools: tools.map(
            ({ name, title, description, inputSchema, outputSchema }) => ({
              name,
              title,
              description,
              inputSchema,
              outputSchema,
            }),
          ),
        },
      };
    }
    case "tools/call": {
      const name = field(message.params, "name");
      const tool = tools.find((candidate) => candidate.name === name);
      if (tool == null)
        return { result: failed(`There's no tool named ${String(name)}.`) };
      try {
        return { result: await tool.run(field(message.params, "arguments")) };
      } catch (error) {
        return {
          result: failed(
            error instanceof Error ? error.message : String(error),
          ),
        };
      }
    }
    default: {
      return {
        error: {
          code: -32_601,
          message: `There's no method named ${String(message.method)}.`,
        },
      };
    }
  }
}

function parsed(line: string): Message | null {
  try {
    const value: unknown = JSON.parse(line);
    return typeof value === "object" && value != null && !Array.isArray(value)
      ? value
      : null;
  } catch {
    return null;
  }
}

export async function serve({
  version,
  input = process.stdin,
  output = process.stdout,
  cwd = process.cwd(),
}: {
  version: string;
  input?: Readable;
  output?: Writable;
  cwd?: string;
}): Promise<void> {
  const send = (reply: Record<string, unknown>): void => {
    output.write(`${JSON.stringify({ jsonrpc: "2.0", ...reply })}\n`);
  };
  const tools = [autofixer(cwd), ...devtoolsTools(createSession(cwd))];
  const respond = async (
    message: Message,
    id: string | number,
  ): Promise<void> => {
    send({ id, ...(await answer(message, version, tools)) });
  };
  const pending: Array<Promise<void>> = [];
  const lines = createInterface({ input });
  for await (const line of lines) {
    if (line.trim() === "") continue;
    const message = parsed(line);
    if (message == null) {
      send({ id: null, error: { code: -32_700, message: "Parse error" } });
      continue;
    }
    if (message.id == null) continue;
    pending.push(respond(message, message.id));
  }
  await Promise.all(pending);
}
