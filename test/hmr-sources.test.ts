import type { SourceMapPayload } from "node:module";
import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { SourceMap } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { runInThisContext } from "node:vm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { App } from "./hmr-harness.ts";
import { byTestId } from "./bridge.ts";
import { startApp, until } from "./hmr-harness.ts";

const evaluated = new Map<string, string>();
const inlined = "//# sourceMappingURL=data:application/json;base64,";

vi.stubGlobal("__nativeEvaluate", (code: string, url: string): unknown => {
  evaluated.set(url, code);
  const run: unknown = runInThisContext(code, { filename: url });
  return run;
});

let app: App;

beforeAll(async () => {
  app = await startApp();
}, 60_000);

afterAll(async () => {
  await app.close();
  vi.unstubAllGlobals();
});

it("evaluates each module natively under its file URL, with a source map that lines up", async () => {
  const file = path.join(app.root, "src", "App.svelte");
  const code = await until(() => evaluated.get(pathToFileURL(file).href));
  await until(() => byTestId("greeting")?.children[0]?.text);
  expect(app.errors).toEqual([]);
  const encoded = code.slice(code.lastIndexOf(inlined) + inlined.length);
  const map = new SourceMap(
    JSON.parse(
      Buffer.from(encoded.split("\n", 1)[0] ?? "", "base64").toString(),
    ) as SourceMapPayload,
  );
  const before = code.slice(0, code.indexOf('"HMR"')).split("\n");
  const entry = map.findEntry(before.length - 1, before.at(-1)?.length ?? 0);
  const line = readFileSync(file, "utf8")
    .split("\n")
    .indexOf('      <txt testid="greeting">{greet("HMR")}</txt>');
  expect(entry).toMatchObject({
    generatedLine: before.length - 1,
    originalSource: "App.svelte",
    originalLine: line,
  });
});
