import type { Attributes, Rule, Step } from "./runtime.ts";
import type { Declaration, Patch } from "./utilities.ts";
import { normalize } from "./css-normalize.ts";
import { hasDynamic } from "./runtime.ts";
import { mapCandidate, NO_EQUIVALENT } from "./utilities.ts";

export type Base = {
  order: number;
  when?: Array<string>;
  target?: "hovered" | "pressed";
  only?: Array<string>;
  with?: Array<string>;
  context?: Array<Step>;
};

export type Problem = { declaration: string; reason: string };

const GENERIC = new Set([
  "serif",
  "ui-serif",
  "monospace",
  "ui-monospace",
  "sans-serif",
  "ui-sans-serif",
  "system-ui",
  "-apple-system",
  "BlinkMacSystemFont",
  "ui-rounded",
  "cursive",
  "fantasy",
]);

function fontsOf(declarations: Array<Declaration>): Map<string, string> {
  const fonts = new Map<string, string>();
  for (const { property, value } of declarations) {
    if (property !== "font-family") continue;
    const first = (value.split(",", 1)[0] ?? "")
      .trim()
      .replaceAll(/^["']|["']$/g, "");
    if (first !== "" && !GENERIC.has(first)) fonts.set(first, first);
  }
  return fonts;
}

function overlap(
  a: Array<string> | undefined,
  b: Array<string> | undefined,
): Array<string> | undefined {
  if (a == null) return b;
  if (b == null) return a;
  return a.filter((tag) => b.includes(tag));
}

function ruleOf(
  patch: Patch,
  base: Base,
  isImportant: boolean,
  hasBoxSizing: boolean,
): Rule | null {
  let attrs: Attributes = patch.attrs;
  if (!hasBoxSizing && "boxsizing" in attrs)
    attrs = Object.fromEntries(
      Object.entries(attrs).filter(([key]) => key !== "boxsizing"),
    );
  if (Object.keys(attrs).length === 0) return null;
  if (base.target != null) attrs = { [base.target]: attrs };
  const only = overlap(base.only, patch.only);
  if (only?.length === 0) return null;
  const rule: Rule = { order: base.order, attrs };
  const when = [...(base.when ?? []), ...(patch.when ?? [])];
  if (when.length > 0) rule.when = when;
  if (only != null) rule.only = only;
  if (base.with != null && base.with.length > 0) rule.with = base.with;
  if (base.context != null && base.context.length > 0)
    rule.context = base.context;
  if (hasDynamic(attrs)) rule.dynamic = true;
  if (isImportant) rule.important = true;
  return rule;
}

function problemsOf(
  declarations: Array<Declaration>,
  fonts: Map<string, string>,
): Array<Problem> {
  const problems: Array<Problem> = [];
  for (const declaration of declarations) {
    const mapping = mapCandidate("", normalize(declaration), () => {}, fonts);
    const [reason] = mapping.problems;
    if (reason != null)
      problems.push({
        declaration: `${declaration.property}: ${declaration.value}`,
        reason:
          reason === NO_EQUIVALENT
            ? `${declaration.property} has no native equivalent`
            : reason,
      });
  }
  return problems;
}

export function styleRules(
  declarations: Array<Declaration>,
  base: Base,
): { rules: Array<Rule>; problems: Array<Problem> } {
  const expanded = declarations.flatMap((declaration) =>
    normalize(declaration),
  );
  const isKeepsBoxSizing = expanded.some(
    (declaration) => declaration.property === "box-sizing",
  );
  const fonts = fontsOf(expanded);
  const rules: Array<Rule> = [];
  const problems: Array<Problem> = [];
  for (const isImportant of [false, true]) {
    const group = expanded.filter(
      (declaration) => declaration.important === isImportant,
    );
    if (group.length === 0) continue;
    const mapping = mapCandidate("", group, () => {}, fonts);
    if (mapping.problems.length > 0)
      problems.push(
        ...problemsOf(
          declarations.filter(
            (declaration) => declaration.important === isImportant,
          ),
          fonts,
        ),
      );
    for (const patch of mapping.patches) {
      const rule = ruleOf(patch, base, isImportant, isKeepsBoxSizing);
      if (rule != null) rules.push(rule);
    }
  }
  return { rules, problems };
}
