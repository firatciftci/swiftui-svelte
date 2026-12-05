import { describe, expect, it } from "vitest";
import { lowerAsyncGenerators } from "@sveltenative/core/hermes";

describe("hermes bundles", () => {
  it("lower async generators and for await loops", async () => {
    const { code } = await lowerAsyncGenerators(
      `export const lines = (async function* (body) {
        for await (const chunk of body) yield JSON.parse(await chunk.text());
      })(stream);`,
      "/app/lines.svelte?svelte&type=script",
    );
    expect(code).not.toMatch(/async\s*function\s*\*|for\s+await/);
    expect(code).toContain("@oxc-project/runtime/helpers/wrapAsyncGenerator");
  });
});
