import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import type { Sample } from "./harness.ts";
import { load, run, runsOnClient, samples } from "./harness.ts";

type Expected = {
  reasons: Record<string, { reason: string; issue: number }>;
  failures: Record<string, Record<string, string>>;
};

const expected = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "expected.json"), "utf8"),
) as Expected;

async function loadSafely(
  name: string,
  sample: string,
): Promise<{ config: Sample; error: null } | { config: null; error: unknown }> {
  try {
    return { config: await load(name, sample), error: null };
  } catch (error) {
    return { config: null, error };
  }
}

export async function suite(name: string, runes: boolean): Promise<void> {
  const failures = expected.failures[name] ?? {};
  const names = samples(name);
  it("lists only samples that exist, each with a known reason", () => {
    expect(
      Object.keys(failures).filter((sample) => !names.includes(sample)),
    ).toEqual([]);
    expect(
      Object.values(failures).filter(
        (reason) => expected.reasons[reason] == null,
      ),
    ).toEqual([]);
  });
  for (const sample of names) {
    const loaded = await loadSafely(name, sample);
    if (loaded.config != null && !runsOnClient(loaded.config)) continue;
    const reason = failures[sample];
    const body = async (): Promise<void> => {
      if (loaded.config == null) throw loaded.error;
      await run(name, sample, loaded.config, runes);
    };
    if (loaded.config?.skip === true) it.skip(sample, body);
    else if (reason == null) it(sample, body);
    else it.fails(`${sample} [${reason}]`, body);
  }
}
