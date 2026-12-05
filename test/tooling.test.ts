import type * as SveltePreprocess from "svelte-preprocess";
import type { PreprocessorGroup } from "svelte/compiler";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { Buffer } from "node:buffer";
import { execFile, spawn } from "node:child_process";
import {
  copyFileSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import postcssNesting from "postcss-nesting";
import * as prettier from "prettier";
import * as sveltePlugin from "prettier-plugin-svelte";
import { compile, preprocess } from "svelte/compiler";
import { afterAll, describe, expect, it } from "vitest";
import { svelteNativePreprocess } from "../src/preprocess.ts";

const { sveltePreprocess } = createRequire(import.meta.url)(
  "svelte-preprocess",
) as typeof SveltePreprocess;

const repo = process.cwd();
const scratch = mkdtempSync(path.join(tmpdir(), "sn-tooling-"));

afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

async function build(
  code: string,
  filename: string,
  before: Array<PreprocessorGroup> = [],
): Promise<{ markup: string; js: string }> {
  const { code: markup } = await preprocess(
    code,
    [...before, svelteNativePreprocess()],
    { filename },
  );
  const { js } = compile(markup, {
    filename,
    experimental: { customRenderer: "@sveltenative/core/renderer" },
  });
  return { markup, js: js.code };
}

describe("prettier-plugin-svelte", () => {
  it("formats the template and the example without changing what they render", async () => {
    const files = globSync([
      "template/src/**/*.svelte",
      "example/src/**/*.svelte",
    ]).filter((file) => !file.includes("paraglide"));
    expect(files.length).toBeGreaterThan(100);
    const changed: Array<string> = [];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      const options = { filepath: file, plugins: [sveltePlugin] };
      const formatted = await prettier.format(source, options);
      expect(await prettier.format(formatted, options), file).toBe(formatted);
      const [before, after] = await Promise.all([
        build(source, file),
        build(formatted, file),
      ]);
      if (
        before.js.replaceAll(/\s+/g, " ") !== after.js.replaceAll(/\s+/g, " ")
      )
        changed.push(file);
    }
    expect(changed).toEqual([]);
  }, 120_000);
});

describe("preprocessors before svelteNativePreprocess()", () => {
  const source = [
    '<script lang="ts">',
    '  enum Level { Low = "low", High = "high" }',
    "  let level: Level = $state(Level.High);",
    '  let name = $state("");',
    "</script>",
    "",
    '<div class="flex flex-col gap-2">',
    "  <p>{level}</p>",
    '  <input bind:value={name} placeholder="Name" />',
    "</div>",
    "",
    '<style lang="postcss">',
    "  div { p { color: red; } }",
    "</style>",
    "",
  ].join("\n");

  for (const [label, group] of [
    [
      "vitePreprocess()",
      vitePreprocess({
        script: true,
        style: {
          configFile: false,
          css: { postcss: { plugins: [postcssNesting()] } },
        },
      }),
    ],
    [
      "svelte-preprocess",
      sveltePreprocess({
        typescript: true,
        postcss: { plugins: [postcssNesting()] },
      }),
    ],
  ] as const) {
    it(`compiles TypeScript and PostCSS through ${label}`, async () => {
      const { markup, js } = await build(source, "Form.svelte", [group]);
      expect(markup).not.toContain("enum Level");
      expect(markup).toMatch(/div p\s*\{/);
      expect(js).toContain("['input', { placeholder: 'Name' }]");
      expect(js).toContain('__sveltenativeBind("value"');
    });
  }
});

describe("svelte-check", () => {
  it("reports a misspelled attribute on a native element", async () => {
    const project = path.join(scratch, "check");
    mkdirSync(project);
    writeFileSync(
      path.join(project, "tsconfig.json"),
      JSON.stringify({
        extends: path.join(repo, "tsconfig.json"),
        compilerOptions: { types: [] },
        include: ["*.svelte", path.join(repo, "src/elements.ts")],
      }),
    );
    writeFileSync(
      path.join(project, "App.svelte"),
      '<div class="flex flex-col gap-2">\n  <sn-label fnt="headline"></sn-label>\n  <sn-label font="headline"></sn-label>\n</div>\n',
    );
    let output: string;
    try {
      ({ stdout: output } = await promisify(execFile)(
        process.execPath,
        [
          path.join(repo, "node_modules/svelte-check/bin/svelte-check"),
          "--workspace",
          project,
          "--tsconfig",
          path.join(project, "tsconfig.json"),
          "--output",
          "machine",
        ],
        { encoding: "utf8" },
      ));
    } catch (error) {
      output = (error as { stdout: string }).stdout;
    }
    const errors = output
      .split("\n")
      .filter((line) => line.includes(" ERROR "));
    expect(errors).toEqual([
      expect.stringMatching(/"App\.svelte" 2:13 .+'\\"fnt\\"' does not exist/),
    ]);
  }, 60_000);
});

type Completion = { label: string; documentation?: string | { value: string } };

describe("the Svelte language server", () => {
  it("completes native element names, attributes, and values from the template's VS Code settings", async () => {
    const project = path.join(scratch, "editor");
    const data = path.join(
      project,
      "node_modules/@sveltenative/core/dist/html-data.json",
    );
    mkdirSync(path.dirname(data), { recursive: true });
    mkdirSync(path.join(project, "src"));
    copyFileSync(path.join(repo, "src/html-data.json"), data);
    const settings = JSON.parse(
      readFileSync(path.join(repo, "template/_vscode/settings.json"), "utf8"),
    ) as { "html.customData": Array<string> };
    const server = spawn(
      process.execPath,
      [
        path.join(repo, "node_modules/svelte-language-server/bin/server.js"),
        "--stdio",
      ],
      { cwd: project, stdio: ["pipe", "pipe", "ignore"] },
    );
    let buffer = Buffer.alloc(0);
    let id = 0;
    const waiting = new Map<number, (result: unknown) => void>();
    const send = (message: object): void => {
      const body = JSON.stringify({ jsonrpc: "2.0", ...message });
      server.stdin.write(
        `Content-Length: ${String(Buffer.byteLength(body))}\r\n\r\n${body}`,
      );
    };
    server.stdout.on("data", (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      for (
        let header = buffer.indexOf("\r\n\r\n");
        header !== -1;
        header = buffer.indexOf("\r\n\r\n")
      ) {
        const length = Number(
          /Content-Length: (\d+)/i.exec(
            buffer.subarray(0, header).toString(),
          )?.[1],
        );
        if (buffer.length < header + 4 + length) return;
        const message = JSON.parse(
          buffer.subarray(header + 4, header + 4 + length).toString(),
        ) as {
          id?: number;
          method?: string;
          result?: unknown;
          params?: { items?: Array<unknown> };
        };
        buffer = buffer.subarray(header + 4 + length);
        if (message.id == null) continue;
        if (message.method == null) {
          waiting.get(message.id)?.(message.result);
          waiting.delete(message.id);
        } else
          send({
            id: message.id,
            result: (message.params?.items ?? []).map(() => null),
          });
      }
    });
    const request = async (
      method: string,
      params: object,
    ): Promise<unknown> => {
      const current = ++id;
      send({ id: current, method, params });
      return new Promise((resolve) => waiting.set(current, resolve));
    };
    const uri = pathToFileURL(path.join(project, "src/App.svelte")).href;
    const complete = async (
      line: number,
      character: number,
    ): Promise<Array<Completion>> => {
      const result = (await request("textDocument/completion", {
        textDocument: { uri },
        position: { line, character },
      })) as { items: Array<Completion> } | null;
      return result?.items ?? [];
    };
    try {
      await request("initialize", {
        processId: process.pid,
        rootUri: pathToFileURL(project).href,
        capabilities: {},
        initializationOptions: {
          configuration: { html: { customData: settings["html.customData"] } },
        },
      });
      send({ method: "initialized", params: {} });
      send({
        method: "textDocument/didOpen",
        params: {
          textDocument: {
            uri,
            languageId: "svelte",
            version: 1,
            text: '<div>\n  <p >Hi</p>\n  <p font="">Hi</p>\n  <sn\n</div>\n',
          },
        },
      });
      const labels = (items: Array<Completion>): Array<string> =>
        items.map((item) => item.label);
      const tags = await complete(3, 5);
      expect(labels(tags)).toEqual(
        expect.arrayContaining(["sn-stack", "sn-tabs"]),
      );
      expect(
        JSON.stringify(tags.find((item) => item.label === "sn-stack")),
      ).toContain("NavigationStack");
      expect(labels(await complete(1, 5))).toEqual(
        expect.arrayContaining(["font", "markdown", "whitespace"]),
      );
      expect(labels(await complete(2, 11))).toEqual(
        expect.arrayContaining(["headline", "caption"]),
      );
    } finally {
      server.kill();
    }
  }, 60_000);
});
