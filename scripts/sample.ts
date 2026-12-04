import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import process from "node:process";
import { parseArgs } from "node:util";

export const parsePercent = (value: string): number => {
  const match = /^(\d+(?:\.\d+)?)%$/.exec(value);
  const percent = match?.[1] == null ? NaN : Number(match[1]);
  if (Number.isNaN(percent) || percent > 100) {
    throw new Error(
      `Expected a percentage from 0% to 100% such as 10%, but got "${value}".`,
    );
  }
  return percent;
};

const fraction = (seed: string, identifier: string): number => {
  const digest = createHash("sha256").update(`${seed}\0${identifier}`).digest();
  return digest.readUIntBE(0, 6) / 2 ** 48;
};

const hasMethod = (identifier: string): boolean =>
  identifier.split("/").length >= 3;

export const sample = (
  identifiers: ReadonlyArray<string>,
  percent: number,
  seed: string,
): Array<string> => {
  const threshold = percent / 100;
  const selected: Array<string> = [];
  for (const identifier of identifiers) {
    if (hasMethod(identifier) && fraction(seed, identifier) < threshold) {
      selected.push(identifier);
    }
  }
  return selected;
};

if (process.argv[1] === import.meta.filename) {
  try {
    const { values } = parseArgs({
      options: { sample: { type: "string" }, seed: { type: "string" } },
    });
    if (values.sample == null || values.seed == null || values.seed === "") {
      throw new Error(
        "Usage: node scripts/sample.ts --sample PERCENT% --seed NAME < identifiers",
      );
    }
    const identifiers = readFileSync(0, "utf8")
      .split("\n")
      .filter((line) => line !== "");
    const selected = sample(
      identifiers,
      parsePercent(values.sample),
      values.seed,
    );
    for (const identifier of selected) process.stdout.write(`${identifier}\n`);
  } catch (error) {
    process.stderr.write(
      `${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  }
}
