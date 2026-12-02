import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { devtoolsEvent } from "@sveltenative/swiftui/devtools/protocol";
import { discover } from "@sveltenative/swiftui/devtools/session";
import type { App } from "./hmr-harness.ts";
import { startApp } from "./hmr-harness.ts";

async function listen(
  url: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<{ status: number; received: () => string }> {
  const response = await fetch(url, { headers, signal });
  let text = "";
  void (async () => {
    if (response.body == null) return;
    const decoder = new TextDecoder();
    for await (const chunk of response.body)
      text += decoder.decode(chunk, { stream: true });
  })().catch(() => {});
  return { status: response.status, received: () => text };
}

describe("the devtools routes on the dev server", () => {
  let app: App;

  beforeAll(async () => {
    app = await startApp();
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it("refuses devtools requests from web pages", async () => {
    const { token } = await discover(app.root);
    for (const headers of [
      { origin: "http://localhost:3000" },
      { origin: "null" },
      { "sec-fetch-site": "cross-site" },
    ]) {
      const call = await fetch(`${app.endpoint}/devtools`, {
        method: "POST",
        headers: {
          ...headers,
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ op: { op: "perf" } }),
      });
      expect(call.status).toBe(403);
      const reply = await fetch(`${app.endpoint}/devtools/reply`, {
        method: "POST",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify({ id: 1, token: "x", ok: true, result: 1 }),
      });
      expect(reply.status).toBe(403);
    }
  });

  it("sends no devtools calls to a web page on the event channel", async () => {
    const { token } = await discover(app.root);
    const controller = new AbortController();
    const page = await listen(
      `${app.endpoint}/events`,
      { origin: "http://localhost:3000" },
      controller.signal,
    );
    expect(page.status).toBe(200);
    void fetch(`${app.endpoint}/devtools`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ op: { op: "perf" } }),
      signal: controller.signal,
    }).catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, 500));
    controller.abort();
    expect(page.received()).toContain("connected");
    expect(page.received()).not.toContain(devtoolsEvent);
  });
});
