import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { App } from "./hmr-harness.ts";
import { byTestId } from "./bridge.ts";
import { edit, startApp, until } from "./hmr-harness.ts";

vi.mock(
  "virtual:sveltenative/routes",
  async () => import("@sveltenative/swiftui/kit/route-slot"),
);

let app: App;

function page(): string | undefined {
  return byTestId("page")?.children[0]?.text;
}

beforeAll(async () => {
  app = await startApp(async (root) => {
    writeFileSync(
      path.join(root, "src", "App.svelte"),
      '<script lang="ts">\n  import { Router } from "@sveltenative/swiftui/kit";\n</script>\n\n<Router />\n',
    );
    mkdirSync(path.join(root, "src", "routes"));
    writeFileSync(
      path.join(root, "src", "routes", "+page.svelte"),
      '<txt testid="page">Home page</txt>\n',
    );
  });
  await until(() => (existsSync(app.outFile) ? true : null));
}, 30_000);

afterAll(async () => {
  await app.close();
});

it("loads route pages from the dev server and swaps an edited one", async () => {
  expect(await until(() => page())).toBe("Home page");
  expect(readFileSync(app.outFile, "utf8")).not.toContain("Home page");
  await edit(path.join(app.root, "src", "routes", "+page.svelte"), (source) =>
    source.replace("Home page", "Edited page"),
  );
  expect(await until(() => (page() === "Edited page" ? page() : null))).toBe(
    "Edited page",
  );
  expect(app.errors).toEqual([]);
}, 30_000);

it("reloads the app when a route is added", async () => {
  const before = statSync(app.outFile).mtimeMs;
  mkdirSync(path.join(app.root, "src", "routes", "about"));
  writeFileSync(
    path.join(app.root, "src", "routes", "about", "+page.svelte"),
    "<txt>About</txt>\n",
  );
  writeFileSync(
    path.join(app.root, "src", "routes", "about", "+page.ts"),
    "export const prerender = false;\n",
  );
  expect(
    await until(() => (statSync(app.outFile).mtimeMs > before ? true : null)),
  ).toBe(true);
}, 30_000);

it("reloads the app when a param matcher is added", async () => {
  const before = statSync(app.outFile).mtimeMs;
  mkdirSync(path.join(app.root, "src", "params"));
  writeFileSync(
    path.join(app.root, "src", "params", "digits.ts"),
    "export function match(value: string): boolean {\n  return /^\\d+$/.test(value);\n}\n",
  );
  expect(
    await until(() => (statSync(app.outFile).mtimeMs > before ? true : null)),
  ).toBe(true);
}, 30_000);

it("reloads the app when a page gains a load function", async () => {
  const file = path.join(app.root, "src", "routes", "about", "+page.ts");
  const before = statSync(app.outFile).mtimeMs;
  await edit(file, (source) =>
    source.concat(
      "export const load = (): { ready: boolean } => ({ ready: true });\n",
    ),
  );
  expect(
    await until(() => (statSync(app.outFile).mtimeMs > before ? true : null)),
  ).toBe(true);
}, 30_000);

it("reloads the app when hooks.client.ts is added", async () => {
  const before = statSync(app.outFile).mtimeMs;
  writeFileSync(
    path.join(app.root, "src", "hooks.client.ts"),
    "export const init = (): void => {};\n",
  );
  expect(
    await until(() => (statSync(app.outFile).mtimeMs > before ? true : null)),
  ).toBe(true);
}, 30_000);
