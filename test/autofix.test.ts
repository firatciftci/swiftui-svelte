import type { Buffer } from "node:buffer";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { autofix, fix } from "@sveltenative/swiftui/autofix";
import { serve } from "@sveltenative/swiftui/mcp";

const repository = path.resolve(import.meta.dirname, "..");
let app = "";

beforeAll(() => {
  mkdirSync(path.join(repository, "build"), { recursive: true });
  app = mkdtempSync(path.join(repository, "build", "autofix-"));
  writeFileSync(
    path.join(app, "svelte.config.js"),
    `import { svelteNativePreprocess } from ${JSON.stringify(path.join(repository, "src", "preprocess.ts"))};

export default {
  preprocess: [svelteNativePreprocess()],
  compilerOptions: { experimental: { customRenderer: "@sveltenative/swiftui/renderer" } },
};
`,
  );
  writeFileSync(
    path.join(app, "eslint.config.js"),
    `import svelte from "eslint-plugin-svelte";
import ts from "typescript-eslint";
import svelteConfig from "./svelte.config.js";

export default ts.config(
  ...ts.configs.recommended,
  ...svelte.configs.recommended,
  {
    files: ["**/*.svelte", "**/*.svelte.ts"],
    languageOptions: {
      parserOptions: { parser: ts.parser, extraFileExtensions: [".svelte"], svelteConfig },
    },
  },
);
`,
  );
});

afterAll(() => {
  rmSync(app, { recursive: true, force: true });
});

function write(name: string, code: string): string {
  const file = path.join(app, name);
  writeFileSync(file, code);
  return file;
}

const component = [
  '<script lang="ts">',
  "  let count = $state(0);",
  "  const doubled = $derived(() => count * 2);",
  "  let picked = $state<string | null>(null);",
  "  let unused = 1;",
  "  const initial = count;",
  "  function bump() {",
  "    count += 1;",
  "  }",
  "</script>",
  "",
  "<vstak spacing={8}>",
  '  <txt font="headlin" colr="red" transition={["fade"]}>{doubled()} {initial}</txt>',
  "  <chart bind:xselection={picked}></chart>",
  '  <textfield bind:value={picked} font="body" size={14}></textfield>',
  '  <btn onclick={bump} class="p-2" data-loc="x">Bump</btn>',
  "</vstak>",
  "",
].join("\n");

describe("autofix", () => {
  it("checks a component through the app's preprocess, compiler options, ESLint, and Svelte's autofixer", async () => {
    const result = await autofix({ code: write("App.svelte", component) });
    expect(result.issues).toEqual([
      expect.stringMatching(
        /^This reference only captures the initial value of `count`\. .+\nhttps:\/\/svelte\.dev\/e\/state_referenced_locally at line 6, column 19$/,
      ),
      "There's no element named <vstak>. Did you mean <vstack>? If <vstak> is a native component, register it with SvelteView(components:). at line 12, column 1",
      `<txt> font="headlin" isn't a value font accepts, so it has no effect. Did you mean "headline"? at line 13, column 8`,
      `<txt> doesn't have an attribute named "colr". Did you mean "color"? at line 13, column 23`,
      `<txt> transition has a part, "fade", that isn't a transition, so that part doesn't play. Use "opacity", "scale", "slide", "blur", "move", "push", { move: edge }, { push: edge }, or { scale: size }, where edge is "top", "bottom", "leading", or "trailing", and size is a number such as 0.95. To play parts together, pass an array such as ["scale", "opacity"]. at line 13, column 34`,
      `<textfield> has both font and size, so it ignores font="body" and uses a fixed-size system font that doesn't follow Dynamic Type. Remove one of them, or set fontname to scale a custom font relative to that text style. at line 15, column 3`,
      "'unused' is assigned a value but never used. at line 5, column 7",
    ]);
    expect(result.suggestions).toEqual([
      'You are passing a function to $derived when declaring "doubled" but $derived expects an expression. You can use $derived.by instead.',
    ]);
    expect(result.require_another_tool_call_after_fixing).toBe(true);
  }, 60_000);

  it("reports a bind: the preprocess rejects where it's written, and skips the checks that need the rewrite", async () => {
    const result = await autofix({
      code: write(
        "Broken.svelte",
        "<script>\n  let x = $state('');\n</script>\n\n<txt bind:value={x}></txt>\n",
      ),
    });
    expect(result).toEqual({
      issues: [
        "<txt> supports bind:a11yfocused, bind:focused, or bind:focus, not bind:value. at line 5, column 6",
      ],
      suggestions: [],
      require_another_tool_call_after_fixing: true,
    });
  }, 60_000);

  it("checks a module with Svelte's compiler and the app's ESLint, without duplicates", async () => {
    const result = await autofix({
      code: write(
        "count.svelte.ts",
        "export const doubled = $derived(() => 1);\nlet unused = 2;\n",
      ),
    });
    expect(result.issues).toEqual([
      "'unused' is never reassigned. Use 'const' instead. at line 2, column 5",
      "'unused' is assigned a value but never used. at line 2, column 5",
      "Cannot export derived state from a module. To expose the current derived value, export a function returning its value\nhttps://svelte.dev/e/derived_invalid_export at line 1, column 1",
    ]);
  }, 60_000);

  it("passes a clean component, and takes source text with a file name", async () => {
    const clean = [
      '<script lang="ts">',
      '  let text = $state("");',
      "</script>",
      "",
      "<vstack>",
      '  <textfield bind:value={text} placeholder="Name" />',
      '  <txt font="headline">{text}</txt>',
      "</vstack>",
      "",
    ].join("\n");
    expect(await autofix({ code: write("Clean.svelte", clean) })).toEqual({
      issues: [],
      suggestions: [],
      require_another_tool_call_after_fixing: false,
    });
    expect(
      await autofix({ code: clean, filename: "Typed.svelte" }, app),
    ).toEqual({
      issues: [],
      suggestions: [],
      require_another_tool_call_after_fixing: false,
    });
  }, 60_000);

  it("falls back to svelteNativePreprocess and the renderer outside an app", async () => {
    const outside = mkdtempSync(path.join(tmpdir(), "autofix-"));
    try {
      const result = await autofix(
        {
          code: '<script>\n  let on = $state(false);\n</script>\n\n<toggle bind:checked={on} variant="swich">Wi-Fi</toggle>\n',
          filename: "Outside.svelte",
        },
        outside,
      );
      expect(result.issues).toEqual([
        `<toggle> variant="swich" isn't a value variant accepts, so it has no effect. Did you mean "switch"? at line 5, column 27`,
      ]);
    } finally {
      rmSync(outside, { recursive: true, force: true });
    }
  }, 60_000);
});

describe("native components", () => {
  it("knows the app's native components and their events from the synced types", async () => {
    mkdirSync(path.join(app, ".sveltenative", "types"), { recursive: true });
    writeFileSync(
      path.join(app, ".sveltenative", "types", "native.json"),
      JSON.stringify({ components: { mapview: ["regionchange"] } }),
    );
    try {
      const result = await autofix({
        code: write(
          "Map.svelte",
          [
            "<script>",
            "  let region = $state(null);",
            "  let zoom = $state(1);",
            "</script>",
            "",
            "<mapview bind:region={region} bind:zoom={zoom}></mapview>",
            "<mapvew></mapvew>",
            "",
          ].join("\n"),
        ),
      });
      expect(result.issues).toEqual([
        `<mapview> doesn't send a zoomchange event, so bind:zoom never updates. Add Event("zoomchange") to its NativeComponent, or pass zoom as a plain attribute. at line 6, column 31`,
        "There's no element named <mapvew>. Did you mean <mapview>? If <mapvew> is a native component, register it with SvelteView(components:). at line 7, column 1",
      ]);
    } finally {
      rmSync(path.join(app, ".sveltenative"), { recursive: true, force: true });
    }
  }, 60_000);
});

describe("sveltenative fix", () => {
  it("prints each file's findings and fails when there are issues", async () => {
    const output = new PassThrough();
    let text = "";
    output.on("data", (chunk: Buffer) => (text += chunk.toString()));
    const broken = write(
      "Typo.svelte",
      '<vstack>\n  <txt colr="red">Hi</txt>\n</vstack>\n',
    );
    const clean = write(
      "Fine.svelte",
      "<vstack>\n  <txt>Hi</txt>\n</vstack>\n",
    );
    expect(await fix([broken, clean], output)).toBe(1);
    expect(text).toBe(
      `${broken}\n  ✖ <txt> doesn't have an attribute named "colr". Did you mean "color"? at line 2, column 8\nChecked 2 files and found 1 issue and 0 suggestions.\n`,
    );
    await expect(fix([])).rejects.toThrow(
      "Pass the files to check, such as sveltenative fix src/App.svelte.",
    );
  }, 60_000);
});

describe("sveltenative mcp", () => {
  it("serves the autofixer over stdio", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    let text = "";
    output.on("data", (chunk: Buffer) => (text += chunk.toString()));
    const done = serve({ version: "9.9.9", input, output, cwd: app });
    const file = write("Served.svelte", '<txt colr="red">Hi</txt>\n');
    for (const message of [
      {
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: "2025-06-18" },
      },
      { jsonrpc: "2.0", method: "notifications/initialized" },
      { jsonrpc: "2.0", id: 2, method: "tools/list" },
      {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "sveltenative-autofixer", arguments: { code: file } },
      },
      {
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: "sveltenative-autofixer", arguments: { code: 4 } },
      },
      { jsonrpc: "2.0", id: 5, method: "resources/list" },
    ])
      input.write(`${JSON.stringify(message)}\n`);
    input.write("not json\n");
    input.end();
    await done;
    const replies = text
      .trim()
      .split("\n")
      .map(
        (line) =>
          JSON.parse(line) as {
            id: unknown;
            result?: Record<string, unknown>;
            error?: { code: number };
          },
      );
    const byId = new Map(replies.map((reply) => [reply.id, reply]));
    expect(byId.get(1)?.result).toMatchObject({
      protocolVersion: "2025-06-18",
      capabilities: { tools: {} },
      serverInfo: { name: "sveltenative", version: "9.9.9" },
    });
    expect(
      (byId.get(2)?.result?.tools as Array<{ name: string }>)[0],
    ).toMatchObject({ name: "sveltenative-autofixer" });
    expect(byId.get(3)?.result).toMatchObject({
      structuredContent: {
        issues: [
          `<txt> doesn't have an attribute named "colr". Did you mean "color"? at line 1, column 6`,
        ],
        suggestions: [],
        require_another_tool_call_after_fixing: true,
      },
    });
    expect(byId.get(4)?.result).toMatchObject({ isError: true });
    expect(byId.get(5)?.error?.code).toBe(-32_601);
    expect(byId.get(null)?.error?.code).toBe(-32_700);
    expect(replies).toHaveLength(6);
  }, 60_000);
});
