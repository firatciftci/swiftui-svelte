import type { IncomingMessage } from "node:http";
import type { SourceMapPayload } from "node:module";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { get } from "node:http";
import { SourceMap } from "node:module";
import { networkInterfaces, tmpdir } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { compile, VERSION } from "svelte/compiler";
import { build, createServer } from "vite";
import { describe, expect, it } from "vitest";
import { annotate } from "@sveltenative/swiftui/locations";
import { networkHost } from "@sveltenative/swiftui/native-environment";
import { fixSvelte } from "@sveltenative/swiftui/svelte-fixes";
import { svelteNative } from "@sveltenative/swiftui/vite";
import type { State } from "../src/tailwind/runtime.ts";
import type { Rgba } from "../src/tailwind/values.ts";
import { buildClassTable } from "../src/tailwind/build.ts";
import { containerTag, lowerMarkup } from "../src/tailwind/lower.ts";
import {
  arithmetic,
  classKey,
  resolveClasses,
} from "../src/tailwind/runtime.ts";
import { ignoredProperties } from "../src/tailwind/utilities.ts";
import { parseColor, toHex, Unsupported } from "../src/tailwind/values.ts";
import { tailwind } from "../src/tailwind/vite.ts";

const base: State = {
  dark: false,
  width: 800,
  height: 600,
  reduceMotion: false,
  rtl: false,
  disabled: false,
  platform: "unknown",
  idiom: "phone",
  increaseContrast: false,
  insets: { top: 0, right: 0, bottom: 0, left: 0 },
  pixelRatio: 2,
  fontScale: 1,
  containers: {},
};

const budget = { minified: 266_000, gzipped: 81_000 };

async function bundle(
  options: { mode?: string; entry?: string } = {},
): Promise<{ code: string; map: string; files: Array<string> }> {
  const result = await build({
    configFile: false,
    logLevel: "silent",
    mode: options.mode ?? "production",
    plugins: [
      svelte(),
      svelteNative({
        entry: options.entry ?? "test/size/main.ts",
        outFile: "size/app.js",
      }),
    ],
    build: { write: false },
    resolve: {
      alias: {
        "@sveltenative/swiftui": path.resolve(import.meta.dirname, "../src"),
      },
    },
  });
  const outputs = Array.isArray(result) ? result : [result];
  let code = "";
  let map = "";
  const files = new Array<string>();
  for (const output of outputs) {
    if (!("output" in output)) continue;
    for (const file of output.output) {
      files.push(file.fileName);
      if (file.type === "chunk") ({ code } = file);
      else if (file.fileName.endsWith(".map")) map = String(file.source);
    }
  }
  return { code, map, files };
}

async function request(
  url: string,
  headers: Record<string, string> = {},
): Promise<{ status: number; tag: string; type: string; body: string }> {
  const response = await new Promise<IncomingMessage>((resolve, reject) => {
    get(url, { headers }, resolve).on("error", reject);
  });
  let body = "";
  for await (const chunk of response) body += String(chunk);
  return {
    status: response.statusCode ?? 0,
    tag: response.headers.etag ?? "",
    type: response.headers["content-type"] ?? "",
    body,
  };
}

async function served(
  url: string,
): Promise<Awaited<ReturnType<typeof request>>> {
  for (let attempt = 0; attempt < 100; attempt++) {
    const response = await request(url);
    if (response.status === 200) return response;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`${url} never loaded.`);
}

describe("the Vite plugin", () => {
  it("keeps the renderer and the host polyfills within budget", async () => {
    const { code } = await bundle();
    const size = { minified: code.length, gzipped: gzipSync(code).length };
    expect(size.minified).toBeGreaterThan(budget.minified / 2);
    expect(size.minified).toBeLessThanOrEqual(budget.minified);
    expect(size.gzipped).toBeLessThanOrEqual(budget.gzipped);
  }, 60_000);

  it("minifies production builds and leaves out the development checks", async () => {
    const { code, files } = await bundle();
    expect(files.toSorted((a, b) => a.localeCompare(b))).toEqual([
      "app.js",
      "app.js.map",
    ]);
    expect(code.split("\n").length).toBeLessThan(50);
    expect(code).not.toContain("doesn't have an attribute");
  }, 60_000);

  it("writes production source maps without the sources or a link to them", async () => {
    const production = await bundle();
    expect(production.code).not.toContain("sourceMappingURL");
    expect(JSON.parse(production.map)).toHaveProperty("mappings");
    expect(JSON.parse(production.map)).not.toHaveProperty("sourcesContent");
    const development = await bundle({ mode: "development" });
    expect(development.code).toContain("sourceMappingURL=app.js.map");
    expect(JSON.parse(development.map)).toHaveProperty("sourcesContent");
  }, 60_000);

  it("keeps development builds readable and checks names", async () => {
    const { code } = await bundle({ mode: "development" });
    expect(code.split("\n").length).toBeGreaterThan(1000);
    expect(code).toContain("doesn't have an attribute");
  }, 60_000);

  it("stamps elements in blocks and components, skips markup, and escapes the path", () => {
    const source =
      '<script lang="ts">\n  const shown: boolean = true;\n</script>\n\n{#if shown}\n  <vstack><txt>Hi <b>there</b></txt></vstack>\n{/if}\n<Card><hstack /></Card>\n';
    const stamped = annotate(source, "/app/src/{id}/A&B.svelte", "/app", {
      stamps: true,
    });
    const file = "src/&#123;id&#125;/A&#38;B.svelte";
    expect(stamped?.code).toBe(
      `<script lang="ts">\n  const shown: boolean = true;\n</script>\n\n{#if shown}\n  <vstack data-loc="${file}:6:3"><txt data-loc="${file}:6:11">Hi <b>there</b></txt></vstack>\n{/if}\n<Card><hstack data-loc="${file}:8:7" /></Card>\n`,
    );
    expect(() =>
      compile(stamped?.code ?? "", { filename: "A.svelte" }),
    ).not.toThrow();
    expect(
      annotate("<Card />", "/app/src/A.svelte", "/app", { stamps: true }),
    ).toBeNull();
    expect(
      annotate("<vstack", "/app/src/A.svelte", "/app", { stamps: true }),
    ).toBeNull();
  });

  it("declares the modifier attributes that an element sets from expressions", () => {
    const source =
      '<vstack spacing={4} opacity={faded ? 0.5 : undefined} padding="8" {background} label="a {b}" onclick={go}><txt>Hi</txt></vstack>';
    expect(
      annotate(source, "/app/src/A.svelte", "/app", { stamps: false })?.code,
    ).toBe(
      '<vstack data-declare="opacity background" spacing={4} opacity={faded ? 0.5 : undefined} padding="8" {background} label="a {b}" onclick={go}><txt>Hi</txt></vstack>',
    );
    expect(
      annotate("<vstack padding={8} />", "/app/src/A.svelte", "/app", {
        stamps: false,
      }),
    ).toBeNull();
    expect(
      annotate(
        "<vstack class=\"p-2 {on ? `bg-red` : ''}\" class:m-1={on} />",
        "/app/src/A.svelte",
        "/app",
        { stamps: false },
      )?.code,
    ).toBe(
      '<vstack data-declare-classes="p-2 bg-red m-1" class="p-2 {on ? `bg-red` : \'\'}" class:m-1={on} />',
    );
  });

  it("stamps each element with its source location in development builds only", async () => {
    const development = await bundle({ mode: "development" });
    expect(development.code).toContain("test/size/Hello.svelte:1:1");
    const production = await bundle();
    expect(production.code).not.toContain("data-loc");
  }, 60_000);

  it("replaces process.env.NODE_ENV, which JavaScriptCore doesn't define", async () => {
    const entry = path.join(
      mkdtempSync(path.join(tmpdir(), "node-env-")),
      "main.ts",
    );
    writeFileSync(entry, "export const mode = process.env.NODE_ENV;\n");
    const production = await bundle({ entry });
    expect(production.code).not.toContain("process.env");
    expect(production.code).toMatch(/["'`]production["'`]/);
    const development = await bundle({ entry, mode: "development" });
    expect(development.code).not.toContain("process.env");
    expect(development.code).toMatch(/["'`]development["'`]/);
  });

  it("injects the class table only into modules that import mountApp", async () => {
    const { transform } = tailwind({ css: "app.css" });
    if (typeof transform !== "function")
      throw new TypeError("Expected a transform hook");
    const inject = async (code: string): Promise<unknown> =>
      Reflect.apply(transform, {}, [code, "/app/src/main.ts"]);
    expect(
      await inject(
        'import { mountApp } from "@sveltenative/swiftui";\nmountApp(App);\n',
      ),
    ).not.toBeNull();
    expect(
      await inject(
        "export function mountApp(root) {}\nthrow new Error(`Pass it to mountApp().`);\n",
      ),
    ).toBeNull();
  });

  it("installs the web APIs before any module of the app runs", async () => {
    const entry = path.join(
      mkdtempSync(path.join(tmpdir(), "entry-order-")),
      "main.ts",
    );
    writeFileSync(
      entry,
      'import { SvelteURLSearchParams } from "svelte/reactivity";\nexport const Params = SvelteURLSearchParams;\n',
    );
    const { code } = await bundle({ entry, mode: "development" });
    const install = code.indexOf("installWebAPIs();");
    expect(install).toBeGreaterThan(-1);
    expect(install).toBeLessThan(code.indexOf("extends URLSearchParams"));
  });

  it("bundles the linear keyed each fix into Svelte's each block", async () => {
    const { code } = await bundle({
      mode: "development",
      entry: "test/native.ts",
    });
    expect(code).toContain("new Map()).set(current, stashed.length)");
    expect(code).not.toContain("new Set()).add(current)");
  }, 60_000);

  it("returns the patched each block without a source map", () => {
    const file = path.resolve(
      "node_modules/svelte/src/internal/client/dom/blocks/each.js",
    );
    const fixed = fixSvelte(readFileSync(file, "utf8"), file);
    expect(fixed?.map).toBeNull();
    expect(fixed?.code).toContain("new Map()).set(current, stashed.length)");
  });

  it("leaves other files and an each block that Svelte already fixed alone", () => {
    const each = "/node_modules/svelte/src/internal/client/dom/blocks/each.js";
    expect(
      fixSvelte("(seen ??= new Set()).add(current);", "/src/each.js"),
    ).toBeNull();
    expect(
      fixSvelte("(seen ??= new Map()).set(current, stashed.length);", each),
    ).toBeNull();
  });

  it("stops the build when Svelte's each block no longer matches the fix", () => {
    const each = "/node_modules/svelte/src/internal/client/dom/blocks/each.js";
    const message = `svelteNative(): Svelte Native patches Svelte's keyed each block so that reversing a long list doesn't slow down, but Svelte ${VERSION} changed that code and the patch no longer applies. Install a Svelte version that this version of Svelte Native supports, or update sveltenative.`;
    expect(() => fixSvelte("export {};", each)).toThrow(message);
    expect(() => fixSvelte("(seen ??= new Set()).add(current);", each)).toThrow(
      message,
    );
  });

  it("explains a missing entry and an outFile that isn't JavaScript", async () => {
    await expect(bundle({ entry: "test/size/missing.ts" })).rejects.toThrow(
      "svelteNative(): there's no entry file at test/size/missing.ts.",
    );
    expect(() => svelteNative({ outFile: "ios/MyApp/Resources" })).toThrow(
      'svelteNative(): outFile must be the path of a .js file, such as "ios/MyApp/Resources/app.js", not "ios/MyApp/Resources".',
    );
  }, 60_000);

  it("builds in watch mode and serves the bundle when hot replacement is off", async () => {
    const outDir = mkdtempSync(path.join(tmpdir(), "sveltenative-"));
    const server = await createServer({
      configFile: false,
      logLevel: "silent",
      plugins: [
        svelte(),
        svelteNative({
          entry: "test/size/main.ts",
          outFile: `${outDir}/app.js`,
        }),
      ],
      resolve: {
        alias: {
          "@sveltenative/swiftui": path.resolve(import.meta.dirname, "../src"),
        },
      },
      server: { port: 0, hmr: false },
    });
    await server.listen();
    try {
      const address = server.httpServer?.address();
      const port = typeof address === "object" ? address?.port : null;
      const base = `http://localhost:${port}`;
      const bundle = await served(`${base}/app.js`);
      expect(bundle.type).toBe("text/javascript");
      expect(bundle.body).toContain("doesn't have an attribute");
      const unchanged = await request(`${base}/app.js`, {
        "if-none-match": bundle.tag,
      });
      expect(unchanged.status).toBe(304);
      const map = await served(`${base}/app.js.map`);
      expect(map.type).toBe("application/json");
      expect(JSON.parse(map.body)).toHaveProperty("mappings");
      const source = await request(`${base}/test/size/main.ts`);
      expect(source.status).toBe(200);
      expect(source.tag).toMatch(/^W\//);
      expect(source.body).toContain("mountApp");
      const versioned = await request(`${base}/app.js?v=1`);
      expect(versioned.tag).toBe(bundle.tag);
    } finally {
      await server.close();
    }
  }, 60_000);

  it("hands the watcher only the paths outside the project, each once", async () => {
    const root = realpathSync(
      mkdtempSync(path.join(tmpdir(), "sveltenative-watch-")),
    );
    const outside = realpathSync(
      mkdtempSync(path.join(tmpdir(), "sveltenative-swift-")),
    );
    mkdirSync(path.join(root, "src", "routes"), { recursive: true });
    writeFileSync(path.join(root, "src", "app.css"), "");
    writeFileSync(path.join(root, "src", "main.ts"), "");
    writeFileSync(
      path.join(root, "src", "routes", "+page.svelte"),
      '<txt class="p-2">Home</txt>\n',
    );
    const added = new Array<string>();
    const server = await createServer({
      root,
      configFile: false,
      logLevel: "silent",
      plugins: [
        {
          name: "record-watched-paths",
          configureServer({ watcher }) {
            const add = watcher.add.bind(watcher);
            watcher.add = (paths) => {
              added.push(...[paths].flat());
              return add(paths);
            };
          },
        },
        tailwind({ css: "src/app.css" }),
        svelteNative({
          entry: "src/main.ts",
          outFile: "out/app.js",
          swift: outside,
        }),
      ],
      server: { port: 0, hmr: false, ws: false },
    });
    try {
      const { pluginContainer } = server.environments.client;
      await pluginContainer.load("\0virtual:sveltenative/tailwind");
      await pluginContainer.load("\0virtual:sveltenative/tailwind");
      server.watcher.add(root);
      server.watcher.add([root, path.join(root, "src")]);
      expect(added).toEqual([outside, path.join(root, "src")]);
    } finally {
      await server.close();
    }
  }, 60_000);
});

async function loadTable(isStrict: boolean): Promise<unknown> {
  const root = realpathSync(
    mkdtempSync(path.join(tmpdir(), "sveltenative-strict-")),
  );
  mkdirSync(path.join(root, "src"));
  writeFileSync(path.join(root, "src", "app.css"), "");
  writeFileSync(
    path.join(root, "src", "Page.svelte"),
    '<txt class="p-2 bg-[nope]">Home</txt>\n',
  );
  const server = await createServer({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [tailwind({ css: "src/app.css", strict: isStrict })],
    server: { port: 0, hmr: false, ws: false },
  });
  try {
    return await server.environments.client.pluginContainer.load(
      "\0virtual:sveltenative/tailwind",
    );
  } finally {
    await server.close();
  }
}

describe("tailwind strict mode", () => {
  it("fails to load the class table with every unsupported class named", async () => {
    await expect(loadTable(true)).rejects.toThrow(
      /"p-2" in src\/Page\.svelte[\s\S]*"bg-\[nope\]" in src\/Page\.svelte/,
    );
    await expect(loadTable(false)).resolves.toBeDefined();
  }, 60_000);
});

async function serveOn(outDir: string, host: string, isHot = false) {
  const server = await createServer({
    configFile: false,
    logLevel: "silent",
    plugins: [
      svelte(),
      svelteNative({ entry: "test/size/main.ts", outFile: `${outDir}/app.js` }),
    ],
    resolve: {
      alias: {
        "@sveltenative/swiftui": path.resolve(import.meta.dirname, "../src"),
      },
    },
    server: { host, port: 0, hmr: isHot },
  });
  await server.listen();
  return server;
}

describe("the dev server listing", () => {
  it("writes the network address beside the bundle, and removes it when the server closes", async () => {
    const lan = Object.values(networkInterfaces())
      .flat()
      .find((address) => address?.family === "IPv4" && !address.internal);
    const outDir = mkdtempSync(path.join(tmpdir(), "sveltenative-"));
    const listing = path.join(outDir, "dev-server.json");
    writeFileSync(listing, '{"url":"http://10.0.0.9:5173/app.js"}\n');
    const local = await serveOn(outDir, "127.0.0.1");
    expect(existsSync(listing)).toBe(false);
    await local.close();
    const server = await serveOn(outDir, "0.0.0.0");
    try {
      if (lan == null) {
        expect(existsSync(listing)).toBe(false);
        return;
      }
      const address = server.httpServer?.address();
      const port = typeof address === "object" ? address?.port : null;
      const { url } = JSON.parse(readFileSync(listing, "utf8")) as {
        url: string;
      };
      expect(url).toMatch(
        new RegExp(
          String.raw`^http://\d+\.\d+\.\d+\.\d+:${String(port)}/app\.js$`,
        ),
      );
      const bundle = await served(url);
      expect(bundle.type).toBe("text/javascript");
    } finally {
      await server.close();
    }
    expect(existsSync(listing)).toBe(false);
  }, 60_000);
});

describe("the source map", () => {
  it("maps errors thrown in route files back to their own lines", async () => {
    const { code, map } = await bundle({ entry: "test/mapped/main.ts" });
    const lookup = new SourceMap(JSON.parse(map) as SourceMapPayload);
    const origin = (text: string): { file: string; line: number } => {
      const offset = code.indexOf(text) - 1;
      expect(offset).toBeGreaterThan(0);
      const before = code.slice(0, offset).split("\n");
      const entry = lookup.findEntry(
        before.length - 1,
        before.at(-1)?.length ?? 0,
      );
      return "originalSource" in entry
        ? { file: entry.originalSource, line: entry.originalLine + 1 }
        : { file: "", line: 0 };
    };
    const load = origin("Route load failed on purpose");
    expect(load.file).toMatch(/test\/mapped\/routes\/broken\/\+page\.ts$/);
    expect(load.line).toBe(2);
    const handler = origin("Page handler failed on purpose");
    expect(handler.file).toMatch(/test\/mapped\/routes\/\+page\.svelte$/);
    expect(handler.line).toBe(3);
  }, 60_000);
});

describe("a production build", () => {
  it("removes a dev server listing beside the bundle, and the dev server's own build keeps it", async () => {
    const outDir = mkdtempSync(path.join(tmpdir(), "sveltenative-"));
    const listing = path.join(outDir, "dev-server.json");
    writeFileSync(listing, '{"url":"http://10.0.0.9:5173/app.js"}\n');
    await build({
      configFile: false,
      logLevel: "silent",
      plugins: [
        svelte(),
        svelteNative({
          entry: "test/size/main.ts",
          outFile: `${outDir}/app.js`,
        }),
      ],
      build: { write: false },
      resolve: {
        alias: {
          "@sveltenative/swiftui": path.resolve(import.meta.dirname, "../src"),
        },
      },
    });
    expect(existsSync(listing)).toBe(false);
    const server = await serveOn(outDir, "0.0.0.0", true);
    try {
      const stub = path.join(outDir, "app.js");
      const contents = (): string =>
        existsSync(stub) ? readFileSync(stub, "utf8") : "";
      const deadline = Date.now() + 30_000;
      while (!contents().includes("startRunner") && Date.now() < deadline)
        await new Promise((resolve) => setTimeout(resolve, 100));
      expect(contents()).toContain("startRunner");
      expect(existsSync(listing)).toBe(
        networkHost(server.config.server.host) != null,
      );
    } finally {
      await server.close();
    }
  }, 60_000);
});

describe("tailwind class table", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-tailwind-"));
  writeFileSync(
    path.join(dir, "app.css"),
    '@import "tailwindcss";\n@custom-variant dark (&:where(.dark, .dark *));\n',
  );
  writeFileSync(
    path.join(dir, "App.svelte"),
    '<vstack class="p-4 bg-white dark:bg-black md:p-2 transition-opacity grid-cols-2"></vstack>\n',
  );

  it("maps utilities to attributes, conditions, and breakpoints", async () => {
    const { table, warnings, files } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    expect(table.tokens["p-4"]?.[0]?.attrs).toMatchObject({
      padding: { top: 16, leading: 16, bottom: 16, trailing: 16 },
    });
    expect(table.tokens["bg-white"]?.[0]?.attrs).toEqual({
      background: "#ffffff",
    });
    expect(table.tokens["dark:bg-black"]?.[0]).toMatchObject({
      when: ["dark"],
    });
    expect(table.tokens["md:p-2"]?.[0]).toMatchObject({ when: [">=768"] });
    expect(table.breakpoints).toContain(768);
    expect(files).toContain(dir);
    expect(warnings).toEqual([]);
  }, 60_000);
});

describe("tailwind class scanning", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-scan-"));
  writeFileSync(path.join(dir, "app.css"), '@import "tailwindcss";\n');
  writeFileSync(
    path.join(dir, "Scan.svelte"),
    [
      '<script lang="ts">',
      '  import { cn } from "./cn.ts";',
      '  let { checked = false, color = "red", wide = false } = $props();',
      '  const extra = cn("p-2", wide && "m-1");',
      "</script>",
      "<txt class=\"text-emerald-500 {checked ? 'font-bold' : ''}\">Don't</txt>",
      "<txt class=\"{color === 'red' ? 'text-orange-500' : 'text-teal-500'}\">It's</txt>",
      '<txt class:underline={checked} labelclass="italic">Plain</txt>',
      '<vstack class="p-4 bg-white"></vstack>',
      "<vstack class={extra}></vstack>",
      '<vstack class={{ "gap-3": wide, truncate: checked }}></vstack>',
      "",
    ].join("\n"),
  );

  it("reads class names from mixed attributes, expressions, directives, and helper calls", async () => {
    const { table, warnings } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    for (const token of [
      "text-emerald-500",
      "font-bold",
      "text-orange-500",
      "text-teal-500",
      "underline",
      "italic",
      "p-2",
      "m-1",
      "p-4",
      "bg-white",
      "gap-3",
      "truncate",
    ])
      expect(table.tokens[token], token).toBeDefined();
    expect(table.statics[classKey("vstack", "p-4 bg-white")]).toBeDefined();
    expect(warnings).toEqual([]);
  }, 60_000);
});

describe("tailwind class scanning in scripts", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-script-scan-"));
  writeFileSync(path.join(dir, "app.css"), '@import "tailwindcss";\n');
  writeFileSync(
    path.join(dir, "variants.ts"),
    [
      'import { cn } from "./cn.ts";',
      "export const button = (variant: string, size: string) =>",
      "  cn(",
      '    "px-4",',
      '    variant === "x" && "bg-red-500",',
      '    size === "lg" ? "text-lg" : "text-sm",',
      '    { "font-bold": variant !== "plain" },',
      '    "bg-blu-500",',
      "  );",
      "",
    ].join("\n"),
  );

  it("warns only about class names in helper calls", async () => {
    const { table, warnings } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    for (const token of [
      "px-4",
      "bg-red-500",
      "text-lg",
      "text-sm",
      "font-bold",
    ])
      expect(table.tokens[token], token).toBeDefined();
    expect(warnings).toEqual([
      `"bg-blu-500" in ${path.relative(process.cwd(), path.join(dir, "variants.ts"))} isn't a Tailwind utility.`,
    ]);
  }, 60_000);
});

describe("tailwind accepted no-ops", () => {
  it("lists every CSS property it accepts without an effect in the docs", () => {
    const docs = readFileSync(
      path.resolve(import.meta.dirname, "../docs/tailwind.md"),
      "utf8",
    );
    const line = docs
      .split("\n")
      .find((text) => text.startsWith("These CSS properties have no native"));
    const listed = Array.from(
      line?.matchAll(/`([a-z][a-z-]*)`/g) ?? [],
      (match) => match[1],
    );
    expect(listed).toEqual(
      [...ignoredProperties].toSorted((a, b) => a.localeCompare(b)),
    );
  });
});

describe("tailwind text and sizing utilities", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-utilities-"));
  writeFileSync(path.join(dir, "app.css"), '@import "tailwindcss";\n');
  writeFileSync(
    path.join(dir, "Text.svelte"),
    '<txt class="text-4xl text-xs tracking-tight leading-tight p-[1em]">x</txt>\n<txt class="aspect-video line-clamp-2 line-clamp-none tabular-nums font-[450] font-[350] font-[600] w-[calc(100%-2rem)]">x</txt>\n',
  );
  const bad = mkdtempSync(path.join(tmpdir(), "sveltenative-bad-size-"));
  writeFileSync(path.join(bad, "app.css"), '@import "tailwindcss";\n');
  writeFileSync(
    path.join(bad, "Bad.svelte"),
    '<txt class="text-[length:var(--missing)] p-4">x</txt>\n',
  );

  it("maps aspect ratios, line clamps, numerals, and rounded weights", async () => {
    const { table, warnings } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    const attrs = (token: string): Array<unknown> =>
      (table.tokens[token] ?? []).map((rule) => rule.attrs);
    expect(attrs("aspect-video")).toContainEqual({ aspectratio: 16 / 9 });
    expect(attrs("line-clamp-2")).toContainEqual({ lines: 2 });
    expect(attrs("line-clamp-none")).toContainEqual({ lines: null });
    expect(attrs("tabular-nums")).toContainEqual({ monospaceddigit: true });
    expect(attrs("font-[450]")).toContainEqual({ weight: "medium" });
    expect(attrs("font-[350]")).toContainEqual({ weight: "light" });
    expect(attrs("font-[600]")).toContainEqual({ weight: "semibold" });
    expect(warnings.map((warning) => warning.replace(/ in \S+/, ""))).toEqual([
      'Tailwind class "font-[450]" isn\'t supported by Svelte Native: font-weight: 450 uses the 500 weight, as a browser would.',
      'Tailwind class "font-[350]" isn\'t supported by Svelte Native: font-weight: 350 uses the 300 weight, as a browser would.',
      "Tailwind class \"w-[calc(100%-2rem)]\" isn't supported by Svelte Native: a length can't combine % with px.",
    ]);
  }, 60_000);

  it("resolves em against the element's own text size", async () => {
    const { table } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    const resolve = (classes: string) =>
      resolveClasses(table, "txt", classes, base).attrs;
    expect(resolve("text-4xl tracking-tight")).toMatchObject({
      size: 36,
      tracking: -0.9,
    });
    expect(resolve("tracking-tight")).toMatchObject({ tracking: -0.4 });
    expect(resolve("text-xs leading-tight")).toMatchObject({ linebox: 15 });
    expect(resolve("text-4xl leading-tight")).toMatchObject({ linebox: 45 });
    expect(resolve("text-xs p-[1em]")).toMatchObject({
      padding: { top: 12, leading: 12, bottom: 12, trailing: 12 },
    });
    expect(resolve("text-4xl p-[1em]")).toMatchObject({
      padding: { top: 36, leading: 36, bottom: 36, trailing: 36 },
    });
  }, 60_000);

  it("builds the rest of the table when one font size can't resolve", async () => {
    const { table, warnings } = await buildClassTable({
      root: process.cwd(),
      css: path.join(bad, "app.css"),
      sources: [bad],
      fonts: {},
    });
    expect(table.tokens["p-4"]).toBeDefined();
    expect(warnings).toEqual([
      expect.stringContaining('"text-[length:var(--missing)]"'),
    ]);
  }, 60_000);
});

describe("tailwind negated state variants", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-negated-"));
  writeFileSync(path.join(dir, "app.css"), '@import "tailwindcss";\n');
  writeFileSync(
    path.join(dir, "Negated.svelte"),
    '<btn class="not-disabled:p-1 enabled:p-2 not-hover:p-3 not-active:p-4 supports-grid:m-1 not-supports-grid:m-2 2xl:m-3 group-hover/item:m-4">x</btn>\n',
  );

  it("applies enabled states and drops the negated hover and press states", async () => {
    const { table, warnings } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    expect(table.tokens["not-disabled:p-1"]?.[0]?.when).toEqual(["enabled"]);
    expect(table.tokens["enabled:p-2"]?.[0]?.when).toEqual(["enabled"]);
    expect(table.tokens["supports-grid:m-1"]?.[0]?.when).toBeUndefined();
    expect(table.tokens["not-supports-grid:m-2"]?.[0]?.when).toEqual(["web"]);
    expect(table.tokens["2xl:m-3"]?.[0]?.when).toEqual([">=1536"]);
    expect(table.tokens["group-hover/item:m-4"]?.[0]?.attrs).toEqual({
      hovered: { margin: { top: 16, leading: 16, bottom: 16, trailing: 16 } },
    });
    expect(table.tokens["not-hover:p-3"]).toBeUndefined();
    expect(table.tokens["not-active:p-4"]).toBeUndefined();
    expect([
      ...new Set(warnings.map((warning) => /"([^"]+)"/.exec(warning)?.[1])),
    ]).toEqual(["not-hover:p-3", "not-active:p-4"]);
    const enabled = { ...base, disabled: false };
    const disabled = { ...base, disabled: true };
    expect(
      resolveClasses(table, "btn", "not-disabled:p-1", enabled).attrs,
    ).toEqual({ padding: { top: 4, leading: 4, bottom: 4, trailing: 4 } });
    expect(
      resolveClasses(table, "btn", "not-disabled:p-1", disabled).attrs,
    ).toEqual({});
  }, 60_000);
});

describe("tailwind class order", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-order-"));
  writeFileSync(path.join(dir, "app.css"), '@import "tailwindcss";\n');
  writeFileSync(
    path.join(dir, "Order.svelte"),
    '<vstack class="p-2 p-4 px-1 mt-2 m-4">x</vstack>\n',
  );

  it("resolves conflicts by the stylesheet, not by the order in the class string", async () => {
    const { table } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    const resolve = (classes: string) =>
      resolveClasses(table, "vstack", classes, base).attrs;
    for (const [first, second] of [
      ["p-2", "p-4"],
      ["px-1", "p-4"],
      ["mt-2", "m-4"],
    ] as const)
      expect(resolve(`${first} ${second}`)).toEqual(
        resolve(`${second} ${first}`),
      );
    expect(resolve("p-4 p-2").padding).toEqual({
      top: 16,
      leading: 16,
      bottom: 16,
      trailing: 16,
    });
    expect(resolve("p-4 px-1").padding).toEqual({
      top: 16,
      leading: 4,
      bottom: 16,
      trailing: 4,
    });
  }, 60_000);
});

describe("tailwind dark theme variables", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-dark-vars-"));
  writeFileSync(
    path.join(dir, "app.css"),
    `@import "tailwindcss";
@custom-variant dark (&:is(.dark *));
@theme inline {
  --color-primary: var(--primary);
  --color-card: var(--card);
}
:root {
  --primary: #111111;
  --card: #ffffff;
}
.dark {
  --primary: #eeeeee;
}
@media (prefers-color-scheme: dark) {
  :root {
    --card: #222222;
  }
}
`,
  );
  writeFileSync(
    path.join(dir, "Theme.svelte"),
    '<vstack class="bg-primary text-card dark:text-primary p-4"></vstack>\n',
  );

  it("switches theme variables that a dark selector or media query overrides", async () => {
    const { table } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    const resolve = (classes: string, isDark: boolean) =>
      resolveClasses(table, "vstack", classes, { ...base, dark: isDark }).attrs;
    expect(resolve("bg-primary", false)).toEqual({ background: "#111111" });
    expect(resolve("bg-primary", true)).toEqual({ background: "#eeeeee" });
    expect(resolve("text-card", false)).toEqual({ color: "#ffffff" });
    expect(resolve("text-card", true)).toEqual({ color: "#222222" });
    expect(resolve("dark:text-primary", true)).toEqual({ color: "#eeeeee" });
    expect(table.tokens["p-4"]).toHaveLength(1);
  }, 60_000);
});

describe("tailwind selector variants", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-selectors-"));
  const unsupported = [
    "peer-checked:bg-red-500",
    "aria-checked:p-1",
    "data-[state=open]:p-2",
    "first:p-3",
    "odd:p-4",
    "even:p-5",
    "open:p-6",
    "invalid:p-7",
    "required:p-8",
    "placeholder:p-9",
    "not-last:p-10",
    "has-[>svg]:px-3",
    "[&_svg]:pointer-events-none",
    "[&_svg:not([class*='size-'])]:size-4",
    "*:data-[slot=icon]:p-11",
    "*:p-12",
  ];
  const supported = [
    "hover:p-1",
    "active:p-2",
    "disabled:p-3",
    "dark:p-4",
    "rtl:p-5",
    "group-hover:p-6",
    "space-x-2",
  ];
  const button =
    "inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 has-[>svg]:px-3 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4";
  writeFileSync(
    path.join(dir, "app.css"),
    '@import "tailwindcss";\n@custom-variant dark (&:where(.dark, .dark *));\n',
  );
  writeFileSync(
    path.join(dir, "Selectors.svelte"),
    `<vstack class="${[...unsupported, ...supported].join(" ")}"></vstack>\n`,
  );
  writeFileSync(
    path.join(dir, "Button.svelte"),
    `<btn class="${button}"></btn>\n`,
  );
  const shadcn = mkdtempSync(path.join(tmpdir(), "sveltenative-shadcn-"));
  writeFileSync(
    path.join(shadcn, "app.css"),
    '@import "tailwindcss";\n@custom-variant dark (&:is(.dark *));\n',
  );
  writeFileSync(
    path.join(shadcn, "Dark.svelte"),
    '<vstack class="dark:p-4 dark:hover:p-2"></vstack>\n',
  );

  it("reads a dark variant written as :is(.dark *)", async () => {
    const { table, warnings } = await buildClassTable({
      root: process.cwd(),
      css: path.join(shadcn, "app.css"),
      sources: [shadcn],
      fonts: {},
    });
    expect(warnings).toEqual([]);
    expect(table.tokens["dark:p-4"]?.[0]?.when).toEqual(["dark"]);
    expect(table.tokens["dark:hover:p-2"]?.[0]?.when).toEqual(["dark"]);
  }, 60_000);

  it("drops selectors that style other elements or states SwiftUI lacks, with one warning each", async () => {
    const { table, warnings } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    for (const token of unsupported) {
      expect(resolveClasses(table, "vstack", token, base).attrs, token).toEqual(
        {},
      );
      expect(
        warnings.filter(
          (warning) =>
            warning.includes(`"${token}"`) &&
            warning.includes("Selectors.svelte"),
        ),
        token,
      ).toHaveLength(1);
    }
    for (const token of supported) {
      expect(
        warnings.some((warning) => warning.includes(`"${token}"`)),
        token,
      ).toBe(false);
    }
    expect(table.tokens["hover:p-1"]?.[0]?.attrs).toHaveProperty("hovered");
    expect(table.tokens["group-hover:p-6"]?.[0]?.attrs).toHaveProperty(
      "hovered",
    );
    expect(table.tokens["dark:p-4"]?.[0]?.when).toEqual(["dark"]);
    expect(table.tokens["rtl:p-5"]?.[0]?.when).toEqual(["rtl"]);
    expect(table.tokens["disabled:p-3"]?.[0]?.when).toEqual(["disabled"]);
    const attrs = resolveClasses(table, "btn", button, base).attrs;
    expect(attrs).not.toHaveProperty("hittestable");
    expect(attrs).not.toHaveProperty("width");
    expect(attrs).not.toHaveProperty("height");
    expect(attrs).toMatchObject({ padding: { leading: 16, trailing: 16 } });
  }, 60_000);
});

describe("press and hover utilities from an app's own CSS", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-press-"));
  writeFileSync(
    path.join(dir, "app.css"),
    `@import "tailwindcss";
@import "${path.resolve("src/tailwind/theme.css")}";
@custom-variant hover (&:not(:where(html[data-pointer="coarse"] *)):hover);
@theme {
  --brightness-hover: 1.125;
  --brightness-active: 0.875;
  --shadow-xs: rgba(50, 50, 93, 0.25) 0px 2px 5px -1px, rgba(0, 0, 0, 0.3) 0px 1px 3px -1px;
  --shadow-lg: rgba(0, 0, 0, 0.1) 0px 2px 3px, rgba(0, 0, 0, 0.1) 0px 4px 6px;
  --shadow-inset-sm: rgba(0, 0, 0, 0.07) 0px 1px 2px inset, rgba(0, 0, 0, 0.07) 0px 2px 4px inset;
}
@utility transition-hover {
  transition-property: scale, box-shadow, filter;
  transition-timing-function: ease-in-out;
  transition-duration: 0.2s;
}
@utility hover-xs {
  @apply transition-hover hover:scale-103 hover:shadow-lg hover:brightness-(--brightness-hover);
}
@utility active-md {
  @apply active:shadow-inset-sm active:brightness-active active:scale-99;
}
`,
  );
  writeFileSync(
    path.join(dir, "Press.svelte"),
    '<btn class="shadow-xs hover-xs active-md"><txt>Save</txt></btn>\n<btn class="ring-2 hover:ring-4 active:bg-linear-to-b active:from-white active:to-black ease-[cubic-bezier(0.4,0,0.2,1)] duration-150"><txt>Ring</txt></btn>\n<btn class="hover:scale-110 ease-linear duration-300"><txt>Linear</txt></btn>\n<btn class="hover:opacity-50 transition"><txt>Default</txt></btn>\n<btn class="duration-100 hover:duration-300 hover:scale-105 active:scale-95"><txt>Own</txt></btn>\n',
  );
  const built = buildClassTable({
    root: process.cwd(),
    css: path.join(dir, "app.css"),
    sources: [dir],
    fonts: {},
  });
  const xs = [
    { color: "#32325d40", y: 2, blur: 5, spread: -1 },
    { color: "#0000004d", y: 1, blur: 3, spread: -1 },
  ];

  it("reads the states that a utility applies, through a custom hover variant", async () => {
    const { table, warnings } = await built;
    expect(warnings).toEqual([]);
    const attrs = resolveClasses(
      table,
      "btn",
      "shadow-xs hover-xs active-md",
      base,
    ).attrs;
    const curve = { type: "easeInOut", duration: 200 };
    expect(attrs).toEqual({
      boxshadow: xs,
      hovered: {
        scale: 1.03,
        brightness: 0.125,
        boxshadow: [
          { color: "#0000001a", y: 2, blur: 3 },
          { color: "#0000001a", y: 4, blur: 6 },
        ],
        animation: curve,
      },
      pressed: {
        scale: 0.99,
        brightness: -0.125,
        boxshadow: [
          { color: "#00000012", y: 1, blur: 2, inset: true },
          { color: "#00000012", y: 2, blur: 4, inset: true },
        ],
        animation: curve,
      },
    });
  }, 60_000);

  it("composes rings and gradients in a state, and takes the curve from the timing function", async () => {
    const { table } = await built;
    const ring = resolveClasses(
      table,
      "btn",
      "ring-2 hover:ring-4 active:bg-linear-to-b active:from-white active:to-black ease-[cubic-bezier(0.4,0,0.2,1)] duration-150",
      base,
    ).attrs;
    const curve = {
      type: "timingCurve",
      curve: [0.4, 0, 0.2, 1],
      duration: 150,
    };
    expect(ring).toMatchObject({
      ring: { width: 2 },
      hovered: { ring: { width: 4 }, animation: curve },
      pressed: {
        background: {
          linear: [
            { color: "#ffffff", location: 0 },
            { color: "#000000", location: 1 },
          ],
        },
        animation: curve,
      },
    });
    const linear = resolveClasses(
      table,
      "btn",
      "hover:scale-110 ease-linear duration-300",
      base,
    ).attrs;
    expect(linear).toEqual({
      hovered: { scale: 1.1, animation: { type: "linear", duration: 300 } },
    });
    expect(
      resolveClasses(table, "btn", "hover:opacity-50 transition", base).attrs,
    ).toEqual({
      hovered: {
        opacity: 0.5,
        animation: {
          type: "timingCurve",
          curve: [0.4, 0, 0.2, 1],
          duration: 150,
        },
      },
    });
    expect(
      resolveClasses(
        table,
        "btn",
        "duration-100 hover:duration-300 hover:scale-105 active:scale-95",
        base,
      ).attrs,
    ).toEqual({
      hovered: { scale: 1.05, animation: { duration: 300 } },
      pressed: { scale: 0.95, animation: { duration: 100 } },
    });
  }, 60_000);
});

describe("native Tailwind utilities", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-native-"));
  writeFileSync(
    path.join(dir, "app.css"),
    `@import "tailwindcss";
@import "${path.resolve("src/tailwind/theme.css")}";
@utility hairline {
  border-width: hairlineWidth();
}
@utility system-label {
  color: platformColor(label);
}
@utility bad-system-color {
  color: platformColor(systemBlue);
}
`,
  );
  writeFileSync(
    path.join(dir, "Native.svelte"),
    '<vstack class="web:p-4 ios:p-2 android:p-6 native:gap-2 tv:p-8 contrast-more:p-1 portrait:p-3 landscape:p-5 rtl:p-7 ltr:p-9 pb-safe-offset-4 pt-safe pb-safe-or-[2px] h-screen-safe hairline corner-rounded tint-red-500 elevation-md ripple-blue-500 system-label bad-system-color"></vstack>\n',
  );
  const built = buildClassTable({
    root: process.cwd(),
    css: path.join(dir, "app.css"),
    sources: [dir],
    fonts: {},
  });

  it("reads platform, idiom, contrast, orientation, and direction conditions", async () => {
    const { table } = await built;
    expect(table.tokens["web:p-4"]?.[0]?.when).toEqual(["web"]);
    expect(table.tokens["ios:p-2"]?.[0]?.when).toEqual(["platform:ios"]);
    expect(table.tokens["android:p-6"]?.[0]?.when).toEqual([
      "platform:android",
    ]);
    expect(table.tokens["native:gap-2"]?.[0]?.when).toEqual(["native"]);
    expect(table.tokens["tv:p-8"]?.[0]?.when).toEqual(["idiom:tv"]);
    expect(table.tokens["contrast-more:p-1"]?.[0]?.when).toEqual([
      "contrast:more",
    ]);
    expect(table.tokens["portrait:p-3"]?.[0]?.when).toEqual([
      "orientation:portrait",
    ]);
    expect(table.tokens["landscape:p-5"]?.[0]?.when).toEqual([
      "orientation:landscape",
    ]);
    expect(table.tokens["rtl:p-7"]?.[0]?.when).toEqual(["rtl"]);
    expect(table.tokens["ltr:p-9"]?.[0]?.when).toEqual(["ltr"]);
  }, 60_000);

  it("keeps device-dependent values for the host to measure", async () => {
    const { table } = await built;
    expect(table.tokens["pb-safe-offset-4"]?.[0]).toMatchObject({
      dynamic: true,
      attrs: {
        padding: {
          bottom: { op: "+", args: [{ op: "insetBottom", args: [] }, 16] },
        },
      },
    });
    expect(table.tokens["pb-safe-or-[2px]"]?.[0]).toMatchObject({
      attrs: {
        padding: {
          bottom: { op: "max", args: [{ op: "insetBottom", args: [] }, 2] },
        },
      },
    });
    expect(table.tokens["pt-safe"]?.[0]).toMatchObject({
      attrs: { padding: { top: { op: "insetTop", args: [] } } },
    });
    expect(table.tokens["h-screen-safe"]?.[0]?.attrs).toEqual({
      height: "infinity",
      boxsizing: "border-box",
    });
    expect(table.tokens.hairline?.[0]).toMatchObject({
      dynamic: true,
      attrs: { $borderWidth: { top: { op: "hairlineWidth", args: [] } } },
    });
  }, 60_000);

  it("maps corners, tint, and Android-only attributes", async () => {
    const { table, warnings } = await built;
    expect(table.tokens["corner-rounded"]?.[0]?.attrs).toEqual({
      cornerstyle: "circular",
    });
    expect(table.tokens["tint-red-500"]?.[0]?.attrs).toEqual({
      tint: "#fb2c36",
    });
    expect(table.tokens["elevation-md"]?.[0]).toMatchObject({
      when: ["platform:android"],
      attrs: { elevation: 6 },
    });
    expect(table.tokens["ripple-blue-500"]?.[0]).toMatchObject({
      when: ["platform:android"],
      attrs: { ripple: { color: "#2b7fff" } },
    });
    expect(warnings).toEqual([
      expect.stringMatching(
        /^Tailwind class "bad-system-color" in .*Native\.svelte isn't supported by Svelte Native: platformColor\(systemBlue\) isn't a system color this library supports\.$/,
      ),
    ]);
  }, 60_000);
});

describe("tailwind filters", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-filters-"));
  writeFileSync(
    path.join(dir, "app.css"),
    `@import "tailwindcss";
@import "${path.resolve("src/tailwind/theme.css")}";
`,
  );
  writeFileSync(
    path.join(dir, "Filters.svelte"),
    '<vstack class="grayscale grayscale-50 grayscale-0 saturate-150 contrast-125 invert invert-0 invert-50 hue-rotate-90 -hue-rotate-15 sepia brightness-50 backdrop-blur-xs backdrop-blur-sm backdrop-blur-md backdrop-blur-lg backdrop-blur-xl backdrop-blur-2xl backdrop-blur-none backdrop-grayscale bg-white/30 rotate-45 -rotate-45 -rotate-[30deg] rotate-none"></vstack>\n',
  );
  it("maps color filters and backdrop blurs", async () => {
    const { table, warnings } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    const attrs = (classes: string): Record<string, unknown> =>
      resolveClasses(table, "vstack", classes, base).attrs;
    expect(attrs("grayscale")).toEqual({ grayscale: 1 });
    expect(attrs("grayscale-50")).toEqual({ grayscale: 0.5 });
    expect(attrs("grayscale grayscale-0")).toEqual({ grayscale: 0 });
    expect(attrs("saturate-150")).toEqual({ saturation: 1.5 });
    expect(attrs("contrast-125")).toEqual({ contrast: 1.25 });
    expect(attrs("invert")).toEqual({ colorinvert: true });
    expect(attrs("invert invert-0")).toEqual({ colorinvert: false });
    expect(attrs("hue-rotate-90")).toEqual({ huerotation: 90 });
    expect(attrs("brightness-50")).toEqual({ brightness: -0.5 });
    expect(attrs("grayscale contrast-125 hue-rotate-90")).toEqual({
      grayscale: 1,
      contrast: 1.25,
      huerotation: 90,
    });
    expect(attrs("backdrop-blur-xs")).toEqual({
      background: "ultraThinMaterial",
    });
    expect(attrs("backdrop-blur-sm")).toEqual({ background: "thinMaterial" });
    expect(attrs("backdrop-blur-md")).toEqual({
      background: "regularMaterial",
    });
    expect(attrs("backdrop-blur-lg")).toEqual({
      background: "regularMaterial",
    });
    expect(attrs("backdrop-blur-xl")).toEqual({ background: "thickMaterial" });
    expect(attrs("backdrop-blur-2xl")).toEqual({
      background: "ultraThickMaterial",
    });
    expect(attrs("backdrop-blur-md backdrop-blur-none")).toEqual({});
    expect(attrs("bg-white/30 backdrop-blur-md")).toEqual({
      background: "regularMaterial",
    });
    expect(attrs("bg-white/30 backdrop-blur-md backdrop-blur-none")).toEqual({
      background: "#ffffff4d",
    });
    expect(warnings).toEqual([
      expect.stringMatching(
        /^Tailwind class "invert-50" .+ only invert\(0\) or invert\(100%\)/,
      ),
      expect.stringMatching(
        /^Tailwind class "sepia" .+ sepia\(\) has no native equivalent/,
      ),
      expect.stringMatching(
        /^Tailwind class "backdrop-grayscale" .+ only blur\(\)/,
      ),
    ]);
  }, 60_000);

  it("reads negative angles", async () => {
    const { table } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    const attrs = (classes: string): Record<string, unknown> =>
      resolveClasses(table, "vstack", classes, base).attrs;
    expect(attrs("rotate-45")).toEqual({ rotation: 45 });
    expect(attrs("-rotate-45")).toEqual({ rotation: -45 });
    expect(attrs("-rotate-[30deg]")).toEqual({ rotation: -30 });
    expect(attrs("rotate-45 rotate-none")).toEqual({ rotation: 0 });
    expect(attrs("-hue-rotate-15")).toEqual({ huerotation: -15 });
  }, 60_000);
});

describe("tailwind layout, lengths, and containers", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-layout-"));
  writeFileSync(
    path.join(dir, "app.css"),
    `@import "tailwindcss";
@import "${path.resolve("src/tailwind/theme.css")}";
@custom-variant md (@container (width >= 48rem));
@theme {
  --text-sm: calc(0.875rem * clamp(0.8, fontScale(), 2));
  --text-sm--line-height: calc(1.25 / 0.875);
  --font-brand: "Avenir", sans-serif;
}
`,
  );
  writeFileSync(
    path.join(dir, "Layout.svelte"),
    '<vstack class="@container mx-auto -mt-2 mb-[env(safe-area-inset-bottom)] grid grid-cols-1 justify-items-center justify-center border-t border-x-red-500 border-b-0 focus:outline-none focus-visible:ring-2 md:p-2 @sm:p-4 @max-xs:min-w-88 justify-between decoration-2 text-balance text-pretty text-sm w-[50vw] w-[calc(10px*2)] gap-[min(4px,1vw)] rounded-[roundToNearestPixel(10px)] content-start table-fixed border-collapse ring-2 ring-red-500 drop-shadow-md"></vstack>\n<hstack class="@container/side flex-row grid-flow-col"></hstack>\n<vstack class="flex flex-col gap-2"></vstack>\n<hstack class="grid gap-1"></hstack>\n<vstack class="w-40 border-2 h-full"></vstack>\n<vstack class="overflow-hidden overflow-visible overflow-clip rounded-lg"></vstack>\n<txt class="uppercase lowercase capitalize normal-case"></txt>\n<txt class="flex-1 grow grow-0 shrink-0 shrink flex-auto flex-none rounded-ss-lg rounded-ee-sm [border:2px_solid_#ff0000] [border-top:3px_solid_#000] [color:inherit]"></txt>\n<txt class="max-w-3xl max-w-full max-w-none text-sm leading-[normal]"></txt>\n<vstack class="shadow-md shadow-lg/20 shadow-red-500/50 inset-shadow-sm inset-ring-2 inset-ring-red-500 shadow-none [box-shadow:inset_0_0_0_1px_#fff,0_1px_2px_#000]"></vstack>\n',
  );
  it("maps margins, stack layout, borders, and focus states", async () => {
    const { table, warnings } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    expect(table.tokens["mx-auto"]?.[0]?.attrs).toEqual({
      margin: { leading: "auto", trailing: "auto" },
    });
    expect(table.tokens["-mt-2"]?.[0]?.attrs).toEqual({ margin: { top: -8 } });
    expect(table.tokens.grid?.[0]).toMatchObject({
      attrs: { css: true },
      only: ["vstack", "lazyvstack", "hstack", "lazyhstack"],
    });
    expect(table.tokens["grid-flow-col"]?.[0]?.attrs).toEqual({
      gridflow: "column",
    });
    expect(table.tokens["justify-items-center"]?.[0]).toMatchObject({
      attrs: { justifyitems: "center" },
    });
    expect(table.tokens["justify-center"]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          attrs: { framealignment: "center" },
          only: ["vstack", "lazyvstack"],
        }),
      ]),
    );
    expect(table.tokens["border-t"]?.[1]?.attrs).toEqual({
      $borderWidth: { top: 1 },
    });
    expect(table.tokens["border-x-red-500"]?.[0]?.attrs).toEqual({
      $borderColor: "#fb2c36",
    });
    expect(
      table.tokens["focus:outline-none"]?.map((rule) => rule.attrs),
    ).toEqual([{}]);
    expect(
      table.tokens["focus-visible:ring-2"]?.map((rule) => rule.attrs),
    ).toEqual([{}]);
    expect(table.tokens["content-start"]?.[0]?.attrs).toEqual({
      aligncontent: "start",
    });
    expect(table.tokens["table-fixed"]?.[0]?.attrs).toEqual({});
    expect(table.tokens["border-collapse"]?.[0]?.attrs).toEqual({});
    expect(warnings).toEqual([
      expect.stringMatching(/^Tailwind class "decoration-2" .+/),
    ]);
  }, 60_000);

  it("compiles container queries to container conditions, not window widths", async () => {
    const { table } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
      ignore: ["decoration-2"],
    });
    expect(table.tokens["@container"]?.[0]?.attrs).toEqual({ container: "" });
    expect(table.tokens["@container/side"]?.at(-1)?.attrs).toEqual({
      container: "side",
    });
    expect(table.tokens["@sm:p-4"]?.[0]?.when).toEqual(["container::>=384"]);
    expect(table.tokens["@max-xs:min-w-88"]?.[0]?.when).toEqual([
      "container::<320",
    ]);
    expect(table.tokens["md:p-2"]?.[0]?.when).toEqual(["container::>=768"]);
    expect(table.breakpoints).not.toContain(320);
    expect(table.tokens["decoration-2"]?.map((rule) => rule.attrs)).toEqual([
      {},
    ]);
  }, 60_000);

  it("sets the direction of a CSS stack from its display and flex direction", async () => {
    const { table } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    expect(resolveClasses(table, "hstack", "grid gap-1", base).attrs).toEqual({
      css: true,
      direction: "vertical",
      grid: true,
      spacing: 4,
      columngap: 4,
      rowgap: 4,
    });
    expect(resolveClasses(table, "vstack", "flex", base).attrs).toEqual({
      css: true,
      direction: "horizontal",
    });
    expect(
      resolveClasses(table, "vstack", "flex flex-col gap-2", base).attrs,
    ).toEqual({
      css: true,
      direction: "vertical",
      spacing: 8,
      columngap: 8,
      rowgap: 8,
    });
    expect(
      resolveClasses(table, "hstack", "flex flex-col", base).attrs,
    ).toEqual({ css: true, direction: "horizontal" });
  }, 60_000);

  it("grows and keeps flex items along the parent stack, whatever the element", async () => {
    const { table } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    for (const element of ["txt", "hstack", "vstack", "img"]) {
      expect(resolveClasses(table, element, "flex-1", base).attrs).toEqual({
        grow: 1,
        shrink: 1,
        basis: "0%",
      });
      expect(resolveClasses(table, element, "grow", base).attrs).toEqual({
        grow: 1,
      });
      expect(resolveClasses(table, element, "shrink-0", base).attrs).toEqual({
        shrink: 0,
      });
    }
    expect(resolveClasses(table, "txt", "flex-1 grow-0", base).attrs).toEqual({
      grow: 0,
      shrink: 1,
      basis: "0%",
    });
    expect(resolveClasses(table, "txt", "flex-auto", base).attrs).toEqual({
      grow: 1,
      shrink: 1,
      basis: "auto",
    });
    expect(resolveClasses(table, "txt", "flex-none", base).attrs).toEqual({
      grow: 0,
      shrink: 0,
      basis: "auto",
    });
    expect(resolveClasses(table, "txt", "shrink", base).attrs).toEqual({
      shrink: 1,
    });
    expect(
      resolveClasses(table, "txt", "rounded-ss-lg rounded-ee-sm", base).attrs,
    ).toEqual({ clipshape: { topLeading: 8, bottomTrailing: 4 } });
    expect(
      resolveClasses(table, "txt", "[border:2px_solid_#ff0000]", base).attrs,
    ).toEqual({
      border: {
        width: { top: 2, leading: 2, bottom: 2, trailing: 2 },
        color: "#ff0000",
      },
    });
    expect(
      resolveClasses(table, "txt", "[border-top:3px_solid_#000]", base).attrs,
    ).toEqual({ border: { width: { top: 3 }, color: "#000000" } });
    expect(table.tokens["[color:inherit]"]).toMatchObject([{ attrs: {} }]);
  }, 60_000);

  it("sizes with border-box and draws rings and shadows without layout space", async () => {
    const { table, warnings } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    expect(
      resolveClasses(table, "vstack", "w-40 border-2", base).attrs,
    ).toMatchObject({
      width: 160,
      boxsizing: "border-box",
      border: { width: { top: 2, leading: 2, bottom: 2, trailing: 2 } },
    });
    expect(resolveClasses(table, "vstack", "h-full", base).attrs).toEqual({
      height: "infinity",
      boxsizing: "border-box",
    });
    expect(
      resolveClasses(table, "vstack", "ring-2 ring-red-500", base).attrs,
    ).toEqual({ ring: { width: 2, color: "#fb2c36" } });
    expect(
      resolveClasses(table, "txt", "max-w-3xl max-w-full", base).attrs,
    ).toEqual({ boxsizing: "border-box" });
    expect(resolveClasses(table, "txt", "max-w-none", base).attrs).toEqual({});
    expect(
      resolveClasses(table, "txt", "text-sm leading-[normal]", base).attrs,
    ).toEqual({ size: 14 });
    expect(resolveClasses(table, "vstack", "ring-2", base).attrs).toEqual({
      ring: { width: 2 },
    });
    expect(
      resolveClasses(table, "vstack", "drop-shadow-md", base).attrs,
    ).toMatchObject({ shadow: { radius: 3, y: 3 } });
    const shadow = (classes: string): unknown =>
      resolveClasses(table, "vstack", classes, base).attrs.boxshadow;
    expect(shadow("shadow-md")).toEqual([
      { color: "#0000001a", y: 4, blur: 6, spread: -1 },
      { color: "#0000001a", y: 2, blur: 4, spread: -2 },
    ]);
    expect(shadow("shadow-lg/20")).toEqual([
      { color: "#00000033", y: 10, blur: 15, spread: -3 },
      { color: "#00000033", y: 4, blur: 6, spread: -4 },
    ]);
    expect(shadow("shadow-lg/20 shadow-red-500/50")).toEqual([
      { color: "#fb2c361a", y: 10, blur: 15, spread: -3 },
      { color: "#fb2c361a", y: 4, blur: 6, spread: -4 },
    ]);
    expect(
      shadow("shadow-md inset-shadow-sm inset-ring-2 inset-ring-red-500"),
    ).toEqual([
      { color: "#0000000d", y: 2, blur: 4, inset: true },
      { color: "#fb2c36", spread: 2, inset: true },
      { color: "#0000001a", y: 4, blur: 6, spread: -1 },
      { color: "#0000001a", y: 2, blur: 4, spread: -2 },
    ]);
    expect(shadow("inset-shadow-sm shadow-md shadow-none")).toEqual([
      { color: "#0000000d", y: 2, blur: 4, inset: true },
    ]);
    expect(shadow("shadow-md shadow-none")).toBe(false);
    expect(shadow("[box-shadow:inset_0_0_0_1px_#fff,0_1px_2px_#000]")).toEqual([
      { color: "#ffffff", spread: 1, inset: true },
      { color: "#000000", y: 1, blur: 2 },
    ]);
    expect(warnings).toEqual([
      expect.stringMatching(/^Tailwind class "decoration-2" .+/),
    ]);
  }, 60_000);

  it("clips with overflow-hidden and overflow-clip", async () => {
    const { table } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    const attrs = (classes: string): Record<string, unknown> =>
      resolveClasses(table, "vstack", classes, base).attrs;
    expect(attrs("overflow-hidden")).toEqual({ clipped: true });
    expect(attrs("overflow-clip")).toEqual({ clipped: true });
    expect(attrs("overflow-hidden overflow-visible")).toEqual({
      clipped: false,
    });
    expect(attrs("rounded-lg overflow-hidden")).toEqual({
      radius: 8,
      clipped: true,
    });
  }, 60_000);

  it("maps text-transform to textcase", async () => {
    const { table } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    const attrs = (classes: string): Record<string, unknown> =>
      resolveClasses(table, "txt", classes, base).attrs;
    expect(attrs("uppercase")).toEqual({ textcase: "uppercase" });
    expect(attrs("lowercase")).toEqual({ textcase: "lowercase" });
    expect(attrs("capitalize")).toEqual({ textcase: "capitalize" });
    expect(attrs("normal-case")).toEqual({ textcase: "none" });
  }, 60_000);

  it("keeps static lengths static and marks runtime expressions dynamic", async () => {
    const { table } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
      ignore: [],
    });
    expect(table.tokens["w-[calc(10px*2)]"]?.map((rule) => rule.attrs)).toEqual(
      [{ width: 20, boxsizing: "border-box" }],
    );
    expect(table.tokens["w-[50vw]"]?.[0]).toMatchObject({
      dynamic: true,
      attrs: {
        width: { op: "*", args: [0.5, { op: "viewportWidth", args: [] }] },
      },
    });
    expect(table.tokens["text-sm"]?.at(-1)).toMatchObject({
      dynamic: true,
      attrs: { linebox: { op: "*" } },
    });
    expect(
      table.tokens["rounded-[roundToNearestPixel(10px)]"]?.[0]?.attrs,
    ).toEqual({ radius: { op: "roundToNearestPixel", args: [10] } });
  }, 60_000);

  it("resolves expressions, container conditions, and text balance at runtime", async () => {
    const { table } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
      ignore: [],
    });
    const scaled = resolveClasses(table, "txt", "text-sm", {
      ...base,
      fontScale: 2,
    });
    expect(scaled.attrs.size).toBe(28);
    expect(scaled.attrs.linebox as number).toBeCloseTo(40);
    const fixed = resolveClasses(table, "txt", "text-sm", base);
    expect(fixed.attrs.size).toBe(14);
    expect(fixed.attrs.linebox as number).toBeCloseTo(20);
    expect(
      resolveClasses(table, "vstack", "@sm:p-4", {
        ...base,
        containers: { "": 500 },
      }).attrs,
    ).toEqual({ padding: { top: 16, leading: 16, bottom: 16, trailing: 16 } });
    expect(
      resolveClasses(table, "vstack", "@sm:p-4", {
        ...base,
        containers: { "": 300 },
      }).attrs,
    ).toEqual({});
    expect(resolveClasses(table, "txt", "text-balance", base).attrs).toEqual({
      balanced: true,
    });
    expect(resolveClasses(table, "txt", "text-pretty", base).attrs).toEqual({});
  }, 60_000);

  it("turns an ignored class into a no-op at runtime, even when it has a mapping", async () => {
    const { table, warnings } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
      ignore: ["@sm:p-*"],
    });
    const resolved = resolveClasses(table, "vstack", "@sm:p-4", {
      ...base,
      containers: { "": 500 },
    });
    expect(resolved.attrs).toEqual({});
    expect(resolved.unmatched).toEqual([]);
    expect(warnings.some((warning) => warning.includes("@sm:p-4"))).toBe(false);
  }, 60_000);
});

describe("tailwind font families", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-fonts-"));
  writeFileSync(
    path.join(dir, "app.css"),
    `@import "tailwindcss";
@import "${path.resolve("src/tailwind/theme.css")}";
@theme {
  --font-brand: "Avenir", sans-serif;
}
`,
  );
  writeFileSync(
    path.join(dir, "Fonts.svelte"),
    '<txt class="font-brand"></txt>\n',
  );

  it("maps a theme font by its first family name", async () => {
    const { table, warnings } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: { Avenir: "Avenir-Medium" },
    });
    expect(table.tokens["font-brand"]?.[0]?.attrs).toEqual({
      fontname: "Avenir-Medium",
    });
    expect(warnings).toEqual([]);
  }, 60_000);
});

describe("tailwind value functions", () => {
  it("returns the minimum of clamp() when its bounds are inverted, as CSS does", () => {
    expect(arithmetic("clamp", [16, 10, 4])).toBe(16);
    expect(arithmetic("clamp", [0, 10, 4])).toBe(4);
    expect(arithmetic("clamp", [0, 2, 4])).toBe(2);
  });

  it("scales the alpha of a color-mix whose weights sum to less than 100%", () => {
    expect(
      parseColor("color-mix(in srgb, #ff0000 30%, #0000ff 30%)"),
    ).toMatchObject({ a: 0.6 });
    expect(parseColor("color-mix(in srgb, #ff0000, #0000ff)")).toMatchObject({
      a: 1,
    });
  });

  it("reads a calc() weight in color-mix and rejects colors it can't parse", () => {
    expect(
      toHex(
        parseColor("color-mix(in srgb, #ff0000 calc(1 * 30%), #0000)") as Rgba,
      ),
    ).toBe("#ff00004d");
    expect(
      toHex(
        parseColor("color-mix(\n  in srgb,\n  #ff0000,\n  #0000ff\n)") as Rgba,
      ),
    ).toBe("#800080");
    expect(() => parseColor("oklch(98% 0 0) calc(1 * 30%)")).toThrow(
      Unsupported,
    );
    expect(() => toHex({ r: NaN, g: 0, b: 0, a: 1 })).toThrow(Unsupported);
  });
});

describe("tailwind layout lowering", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-lower-"));
  const classes = [
    "flex",
    "flex-col",
    "flex-wrap",
    "gap-2",
    "gap-x-4",
    "items-center",
    "items-start",
    "p-4",
    "p-2",
    "w-16",
    "w-1/2",
    "h-full",
    "flex-1",
    "flex-none",
    "shrink",
    "absolute",
    "mx-auto",
    "justify-center",
    "grid",
    "grid-cols-2",
    "visible",
    "dark:p-2",
    "landscape:gap-2",
  ];
  writeFileSync(path.join(dir, "app.css"), '@import "tailwindcss";\n');
  writeFileSync(
    path.join(dir, "Classes.svelte"),
    `${classes.map((name) => `<txt class="${name}"></txt>`).join("\n")}\n`,
  );
  const built = buildClassTable({
    root: process.cwd(),
    css: path.join(dir, "app.css"),
    sources: [dir],
    fonts: {},
  });

  const sectionDir = mkdtempSync(path.join(tmpdir(), "sveltenative-section-"));
  writeFileSync(
    path.join(sectionDir, "app.css"),
    '@import "tailwindcss";\n.section .p-2 { padding: 8px; }\n',
  );
  writeFileSync(
    path.join(sectionDir, "Classes.svelte"),
    '<txt class="p-2"></txt>\n',
  );
  const sectioned = buildClassTable({
    root: process.cwd(),
    css: path.join(sectionDir, "app.css"),
    sources: [sectionDir],
    fonts: {},
  });

  async function lower(source: string): Promise<string> {
    const { table } = await built;
    return lowerMarkup(source, table);
  }

  it("leaves a container unchanged when an ancestor rule restyles its padding class or its child's", async () => {
    const { table } = await sectioned;
    const container = '<vstack class="flex flex-col p-2 items-start"></vstack>';
    const child =
      '<vstack class="flex flex-col gap-2 items-start"><txt class="p-2"></txt></vstack>';
    expect(lowerMarkup(container, table)).toBe(container);
    expect(lowerMarkup(child, table)).toBe(child);
  }, 60_000);

  it("lowers a row's gap and alignment into native attributes", async () => {
    expect(
      await lower(
        '<hstack class="flex gap-2 items-center"><txt>a</txt></hstack>',
      ),
    ).toBe('<hstack spacing={8} alignment="center"><txt>a</txt></hstack>');
  }, 60_000);

  it("picks the stack tag that matches a container's direction", async () => {
    const { table } = await built;
    expect(containerTag(table, "flex")).toBe("hstack");
    expect(containerTag(table, "flex flex-col")).toBe("vstack");
    expect(containerTag(table, "grid grid-cols-2")).toBe("hstack");
    expect(containerTag(table, "gap-2")).toBe("vstack");
  }, 60_000);

  it("lowers a column's padding and leading alignment", async () => {
    expect(
      await lower('<vstack class="flex flex-col p-4 items-start"></vstack>'),
    ).toBe(
      '<vstack alignment="leading" padding={{"top":16,"leading":16,"bottom":16,"trailing":16}}></vstack>',
    );
  }, 60_000);

  it("keeps the other attributes on a lowered container in place", async () => {
    expect(
      await lower(
        '<vstack class="flex flex-col gap-2 items-start" id={id} data-x="y"></vstack>',
      ),
    ).toBe(
      '<vstack id={id} data-x="y" spacing={8} alignment="leading"></vstack>',
    );
  }, 60_000);

  it("lowers a self-closing container", async () => {
    expect(await lower('<hstack class="flex gap-2 items-center" />')).toBe(
      '<hstack spacing={8} alignment="center" />',
    );
  }, 60_000);

  it("lowers a container when a class sets an attribute to false", async () => {
    expect(
      await lower('<hstack class="flex visible gap-2 items-center"></hstack>'),
    ).toBe('<hstack spacing={8} alignment="center"></hstack>');
  }, 60_000);

  it.each([
    [
      "a wrapping container",
      '<vstack class="flex flex-col flex-wrap items-start"></vstack>',
    ],
    [
      "a grid container",
      '<vstack class="grid grid-cols-2 items-start"></vstack>',
    ],
    [
      "a reactive container",
      '<hstack class="flex dark:p-2 gap-2 items-center"></hstack>',
    ],
    [
      "a contextual container",
      '<hstack class="flex landscape:gap-2 items-center"></hstack>',
    ],
    [
      "a container whose column gap differs from its spacing",
      '<hstack class="flex gap-2 gap-x-4 items-center"></hstack>',
    ],
    [
      "a container with a non-start justification",
      '<vstack class="flex flex-col justify-center items-start"></vstack>',
    ],
    [
      "a container that sets an emitted attribute itself",
      '<hstack class="flex gap-2 items-center" spacing={4}></hstack>',
    ],
    [
      "a container with a spread",
      '<hstack class="flex gap-2 items-center" {...rest}></hstack>',
    ],
    [
      "a container with a class directive",
      '<hstack class="flex gap-2 items-center" class:active={on}></hstack>',
    ],
    [
      "a container with a style attribute",
      '<hstack class="flex gap-2 items-center" style="color: red"></hstack>',
    ],
    ["a container with a dynamic class", "<hstack class={cls}></hstack>"],
    ["a container with a bare class attribute", "<hstack class></hstack>"],
    ["a container without a class attribute", "<hstack></hstack>"],
    ["an element that is not a stack", '<txt class="flex gap-2"></txt>'],
  ])(
    "leaves %s unchanged",
    async (_, source) => {
      expect(await lower(source)).toBe(source);
    },
    60_000,
  );

  it("lowers a container whose expression holds an escaped quote", async () => {
    expect(
      await lower(
        String.raw`<hstack class="flex gap-2 items-center" title={"a\"b"}></hstack>`,
      ),
    ).toBe(
      String.raw`<hstack title={"a\"b"} spacing={8} alignment="center"></hstack>`,
    );
  }, 60_000);

  it("parses unquoted, dynamic, and empty attribute values without lowering a container that sets no alignment", async () => {
    const source =
      '<hstack class=flex title={"}"} aria-label="{x}" data-empty= ></hstack>';
    expect(await lower(source)).toBe(source);
  }, 60_000);

  it.each([
    ["a flexible child", '<txt class="flex-1"></txt>'],
    ["a child that does not shrink", '<txt class="flex-none"></txt>'],
    ["a child sized in percent", '<txt class="w-1/2"></txt>'],
    ["a child that fills its container", '<txt class="h-full"></txt>'],
    ["an absolutely positioned child", '<txt class="absolute"></txt>'],
    ["a child with an auto margin", '<txt class="mx-auto"></txt>'],
    ["a reactive child", '<txt class="dark:p-2"></txt>'],
    ["a child with a dynamic class", "<txt class={cls}></txt>"],
    ["a child with a spread", "<txt {...props}></txt>"],
    ["a child with a class directive", "<txt class:bold={on}></txt>"],
    ["a component child", '<Label class="p-2"></Label>'],
    [
      "a blocked child inside an if block",
      '{#if show}<txt class="flex-1"></txt>{/if}',
    ],
    ["an html child", "{@html body}"],
    ["a render child", "{@render item()}"],
    ["an await child", "{#await promise}<txt/>{/await}"],
  ])(
    "leaves a container with %s unchanged",
    async (_, child) => {
      const source = `<vstack class="flex flex-col gap-2 items-start">${child}</vstack>`;
      expect(await lower(source)).toBe(source);
    },
    60_000,
  );

  it.each([
    ["a padded child", '<txt class="p-2"></txt>'],
    ["a sized child", '<txt class="w-16"></txt>'],
    ["a shrinking child", '<txt class="shrink"></txt>'],
  ])(
    "lowers a container with %s",
    async (_, child) => {
      expect(
        await lower(
          `<vstack class="flex flex-col gap-2 items-start">${child}</vstack>`,
        ),
      ).toBe(`<vstack spacing={8} alignment="leading">${child}</vstack>`);
    },
    60_000,
  );

  it("lowers containers inside if and each blocks beside else and text", async () => {
    expect(
      await lower(
        '{#if show}<hstack class="flex gap-2 items-center"><txt/></hstack>{:else}{x}{/if}{#each items as item}<vstack class="flex flex-col gap-2 items-start"><txt class="p-2"/></vstack>{/each}',
      ),
    ).toBe(
      '{#if show}<hstack spacing={8} alignment="center"><txt/></hstack>{:else}{x}{/if}{#each items as item}<vstack spacing={8} alignment="leading"><txt class="p-2"/></vstack>{/each}',
    );
  }, 60_000);

  it("skips comments, scripts, and styles and lowers the markup around them", async () => {
    expect(
      await lower(
        '<!-- <hstack class="flex gap-2"></hstack> --><script>const s = "<hstack class=\'gap-2\'>";</script><style>.a {}</style><hstack class="flex gap-2 items-center"></hstack>',
      ),
    ).toBe(
      '<!-- <hstack class="flex gap-2"></hstack> --><script>const s = "<hstack class=\'gap-2\'>";</script><style>.a {}</style><hstack spacing={8} alignment="center"></hstack>',
    );
  }, 60_000);

  it.each([
    ["an unclosed container", '<hstack class="flex gap-2"><txt></txt>'],
    ["a mismatched closing tag", '<hstack class="flex gap-2"></vstack>'],
    ["a closing tag at the root", "</hstack>"],
    ["an unterminated quoted attribute", '<hstack class="flex gap-2></hstack>'],
    [
      "an attribute name that starts with a quote",
      '<hstack "x" class="flex gap-2"></hstack>',
    ],
    ["a tag that opens with no name", "a < b"],
    ["an unclosed block", "{#if show}<txt/>"],
    ["a block closed with another name", "{#if show}<txt/>{/each}"],
    [
      "an unterminated brace expression",
      '<hstack class="flex gap-2 items-center" title={"></hstack>',
    ],
    ["an unterminated comment", "<!-- <hstack></hstack>"],
    ["an unclosed brace expression", '<hstack class="flex gap-2" title={a'],
    ["an unterminated script", "<script>const s = 1;"],
    [
      "an attribute with no value at the end",
      '<hstack class="flex gap-2" title=',
    ],
  ])(
    "returns markup unchanged when it has %s",
    async (_, source) => {
      expect(await lower(source)).toBe(source);
    },
    60_000,
  );
});
