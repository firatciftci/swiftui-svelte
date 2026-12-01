import type { AtRule, Rule as CssRule } from "postcss";
import postcss from "postcss";
import type { Base } from "./css-rules.ts";
import type { Rule, Step } from "./runtime.ts";
import type { Declaration } from "./utilities.ts";
import {
  conditionsOf,
  declarationsOf,
  eachRule,
  selectorList,
} from "./build.ts";
import { styleRules } from "./css-rules.ts";

type Compound = {
  tag?: string;
  classes: Array<string>;
  states: Array<string>;
  specificity: number;
};
type Target = { token: string; base: Base & { when: Array<string> } };
type Group = { wraps: Array<AtRule>; declarations: Array<Declaration> };

const SCOPE = /^svelte-[a-z0-9]+$/;
const PART = /([.:]?)((?:\\.|[\w-])+|\*)(?:\(([^()]*)\))?/g;
const IGNORED = new Set(["focus", "focus-visible", "focus-within"]);
const STATES: Readonly<
  Record<string, { when?: string; target?: "hovered" | "pressed" }>
> = {
  hover: { target: "hovered" },
  active: { target: "pressed" },
  disabled: { when: "disabled" },
  enabled: { when: "enabled" },
};

function selectorProblem(selector: string): string | undefined {
  const outside = selector.replaceAll(/\([^()]*\)/g, "()");
  if (/[+~]/.test(outside))
    return "it styles siblings, and SwiftUI elements can't be styled by their siblings";
  if (outside.includes("["))
    return "attribute selectors don't exist in SwiftUI";
  if (outside.includes("#"))
    return "id selectors aren't supported, so use a class";
  if (outside.includes("::")) return "pseudo-elements don't exist in SwiftUI";
  return undefined;
}

function addPart(
  compound: Compound,
  kind: string,
  name: string,
  argument: string | undefined,
): string | undefined {
  if (kind === ".") {
    compound.classes.push(name);
    compound.specificity += 100;
  } else if (kind === "") {
    if (name === "*") return undefined;
    compound.tag = name;
    compound.specificity += 1;
  } else if (argument == null) {
    compound.states.push(name);
    compound.specificity += 100;
  } else if (name === "where" && /^\.[\w-]+$/.test(argument))
    compound.classes.push(argument.slice(1));
  else return `:${name}() isn't supported`;
  return undefined;
}

function compoundOf(text: string): Compound | string {
  const compound: Compound = { classes: [], states: [], specificity: 0 };
  for (const [, kind = "", name = "", argument] of text.matchAll(PART)) {
    const problem = addPart(
      compound,
      kind,
      name.replaceAll("\\", ""),
      argument,
    );
    if (problem != null) return problem;
  }
  return compound;
}

function compoundsOf(
  selector: string,
): string | { compounds: Array<Compound>; children: Array<boolean> } {
  const compounds: Array<Compound> = [];
  const children: Array<boolean> = [];
  let isChild = false;
  for (const part of selector.replaceAll(">", " > ").trim().split(/\s+/)) {
    if (part === ">") {
      isChild = true;
      continue;
    }
    const compound = compoundOf(part);
    if (typeof compound === "string") return compound;
    if (compounds.length > 0) children.push(isChild);
    compounds.push(compound);
    isChild = false;
  }
  return { compounds, children };
}

function statesOf(
  subject: Compound,
): (Pick<Base, "target"> & { when: Array<string> }) | string {
  const when: Array<string> = [];
  let target: "hovered" | "pressed" | undefined;
  for (const state of subject.states) {
    const known = STATES[state];
    if (known == null) return `the :${state} state has no native equivalent`;
    if (known.when != null) when.push(known.when);
    if (known.target == null) continue;
    if (target != null && target !== known.target)
      return ":hover and :active can't both apply to one rule";
    target = known.target;
  }
  return { when, target };
}

function contextOf(
  compounds: Array<Compound>,
  children: Array<boolean>,
): Array<Step> | string {
  const context: Array<Step> = [];
  for (let index = compounds.length - 2; index >= 0; index--) {
    const ancestor = compounds[index];
    if (ancestor == null) continue;
    const [state] = ancestor.states;
    if (state != null)
      return `the :${state} state only works on the element that the rule styles`;
    const step: Step = { classes: ancestor.classes };
    if (ancestor.tag != null) step.tags = [ancestor.tag];
    if (children[index] === true) step.child = true;
    context.push(step);
  }
  return context;
}

function targetOf(selector: string, position: number): Target | string | null {
  const parsed = selectorProblem(selector) ?? compoundsOf(selector);
  if (typeof parsed === "string") return parsed;
  const { compounds, children } = parsed;
  const subject = compounds.at(-1);
  if (subject == null || subject.states.some((state) => IGNORED.has(state)))
    return null;
  const states = statesOf(subject);
  if (typeof states === "string") return states;
  const context = contextOf(compounds, children);
  if (typeof context === "string") return context;
  const token =
    subject.classes.find((name) => !SCOPE.test(name)) ?? subject.classes[0];
  if (token == null)
    return "it needs a class, or an element in this component, to match";
  const others = subject.classes.filter((name) => name !== token);
  let specificity = 0;
  for (const compound of compounds) specificity += compound.specificity;
  return {
    token,
    base: {
      ...states,
      order: 1e9 + specificity * 1e5 + position,
      only: subject.tag == null ? undefined : [subject.tag],
      with: others.length > 0 ? others : undefined,
      context: context.length > 0 ? context : undefined,
    },
  };
}

function shown(selector: string): string {
  return selector
    .replaceAll(/:where\(\.svelte-[a-z0-9]+\)/g, "")
    .replaceAll(/\.svelte-[a-z0-9]+/g, "")
    .trim();
}

function groupsOf(rule: CssRule, wraps: Array<AtRule>): Array<Group> {
  const groups = new Map<string, Group>();
  const list: Array<Group> = [];
  for (const entry of declarationsOf(rule, wraps)) {
    const key = entry.wraps.map((wrap) => wrap.toString()).join("\0");
    let group = groups.get(key);
    if (group == null) {
      group = { wraps: entry.wraps, declarations: [] };
      groups.set(key, group);
      list.push(group);
    }
    group.declarations.push(entry.declaration);
  }
  return list;
}

export function compileStylesheet(
  css: string,
  file: string,
): { tokens: Record<string, Array<Rule>>; warnings: Array<string> } {
  const tokens: Record<string, Array<Rule>> = {};
  const warnings = new Set<string>();
  const warn = (subject: string, reason: string): void => {
    warnings.add(
      `"${subject}" in ${file} isn't supported by Svelte Native: ${reason}.`,
    );
  };
  const compile = (target: Target, group: Group, selector: string): void => {
    const conditions = conditionsOf(group.wraps);
    if (conditions.problem != null) {
      warn(shown(selector), conditions.problem);
      return;
    }
    const { rules, problems } = styleRules(group.declarations, {
      ...target.base,
      when: [...target.base.when, ...conditions.when],
    });
    for (const problem of problems) warn(problem.declaration, problem.reason);
    if (rules.length > 0) (tokens[target.token] ??= []).push(...rules);
  };
  let position = 0;
  eachRule(postcss.parse(css), [], (list, rule, wraps) => {
    const order = position++;
    const groups = groupsOf(rule, wraps);
    for (const part of selectorList(list)) {
      const selector = part.trim();
      const target = targetOf(selector, order);
      if (typeof target === "string") warn(shown(selector), target);
      else if (target != null)
        for (const group of groups) compile(target, group, selector);
    }
  });
  return { tokens, warnings: [...warnings] };
}
