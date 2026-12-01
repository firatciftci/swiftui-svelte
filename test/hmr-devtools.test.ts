import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { App } from "./hmr-harness.ts";
import { repository, startApp, until } from "./hmr-harness.ts";

describe("the Svelte devtools in a native dev session", () => {
  let app: App;

  beforeAll(async () => {
    app = await startApp((root) => {
      const config = path.join(root, "vite.config.mjs");
      const devtools = path.join(
        repository,
        "node_modules/@sveltejs/vite-devtools-svelte/dist/index.mjs",
      );
      writeFileSync(
        config,
        readFileSync(config, "utf8")
          .replace(
            "export default {",
            () =>
              `import { svelteDevtools } from ${JSON.stringify(devtools)};\n\nexport default {`,
          )
          .replace("  plugins: [", "  plugins: [\n    svelteDevtools(),"),
      );
    });
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it("tracks the app's components through the devtools' wrapped client", async () => {
    const names = await until(() => {
      const instances = (
        globalThis as {
          __SVELTE_DEVTOOLS__?: { _instances: Map<number, { name: string }> };
        }
      ).__SVELTE_DEVTOOLS__?._instances;
      return instances == null || instances.size === 0
        ? null
        : Array.from(instances.values(), (instance) => instance.name);
    });
    expect(names).toContain("App");
  }, 30_000);

  it("shows the app's components on the devtools' MCP endpoint", async () => {
    const plugin = app.server.config.plugins.find(
      (candidate) => candidate.name === "vite-devtools-svelte",
    ) as { api: { getDevtoolsToken: () => string } } | undefined;
    const token = plugin?.api.getDevtoolsToken() ?? "";
    const call = async (): Promise<string> => {
      const response = await fetch(
        app.endpoint.replace("/@sveltenative", "/__svelte-devtools/mcp"),
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
            "x-svelte-devtools-token": token,
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: { name: "get_live_components", arguments: {} },
          }),
        },
      );
      return response.text();
    };
    let reply = await call();
    for (
      let attempt = 0;
      attempt < 50 && !reply.includes("App.svelte");
      attempt++
    ) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      reply = await call();
    }
    expect(reply).toContain("App.svelte");
  }, 30_000);
});
