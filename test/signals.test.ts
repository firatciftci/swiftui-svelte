import MagicString from "magic-string";
import { readFileSync } from "node:fs";
import path from "node:path";
import { flushSync } from "svelte";
import { parse } from "svelte/compiler";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type {
  Binding,
  DragState,
  ScrollState,
  Value,
} from "@sveltenative/swiftui/signals-ir";
import { placeExecution } from "@sveltenative/swiftui/placement";
import {
  bound,
  clamp,
  interpolate,
  placed,
  time,
} from "@sveltenative/swiftui/signals";
import {
  evaluate,
  EvaluationError,
  resting,
} from "@sveltenative/swiftui/signals-ir";
import {
  attribute,
  byTestId,
  commits,
  drive,
  mountComponent,
  reset,
  settle,
} from "./bridge.ts";
import Card from "./components/signals/Card.svelte";
import Live from "./components/signals/Live.svelte";

type Conformance = {
  sources: Record<string, Record<string, unknown>>;
  environment: Record<string, unknown>;
  time: number;
  cases: Array<{
    label: string;
    javascript: string;
    binding: Binding;
    result: Value;
    tolerance?: number;
  }>;
  errors: Array<{ label: string; binding: Binding }>;
};

const conformance = JSON.parse(
  readFileSync(
    path.resolve(import.meta.dirname, "../conformance/signals.json"),
    "utf8",
  ),
) as Conformance;

const inputs = {
  source: (id: number) => conformance.sources[String(id)],
  environment: () => conformance.environment,
  time: () => conformance.time,
};

const header =
  '<script lang="ts">\n  import { clamp, drag, interpolate, scroll, time } from "@sveltenative/swiftui/signals";\n  import { env } from "@sveltenative/swiftui/env";\n  const card = drag();\n  const page = scroll();\n  let k = $state(3);\n';

function place(
  script: string,
  markup: string,
): { code: string; warnings: Array<string> } {
  const content = `${header}${script}</script>\n\n${markup}\n`;
  const code = new MagicString(content);
  const warnings = placeExecution(
    content,
    parse(content, { modern: true }),
    code,
  ).map((warning) => warning.message);
  return { code: code.toString(), warnings };
}

function bindingOf(code: string, name: string): Binding {
  const match = new RegExp(
    String.raw`${name}=\{__sveltenativeBound\((.+?)\)\}`,
  ).exec(code);
  if (match == null) throw new Error(`${name} isn't lowered:\n${code}`);
  const [ir = "", sources = "", params = ""] = (match[1] ?? "").split(", [", 3);
  return {
    $derive: JSON.parse(ir) as Binding["$derive"],
    sources: sources
      .replaceAll("]", "")
      .split(", ")
      .filter((item) => item !== "")
      .map((item) => (item === "card" ? 1 : 2)),
    params: params === "]" ? [] : [params.slice(0, -1)],
  };
}

describe("the IR evaluator", () => {
  it.each(conformance.cases)("$label", ({ binding, result, tolerance }) => {
    const actual = evaluate(binding, inputs);
    if (tolerance == null || typeof result !== "number")
      expect(actual).toEqual(result);
    else expect(actual).toBeCloseTo(result, 12);
  });

  it.each(conformance.errors)("$label", ({ binding }) => {
    expect(() => evaluate(binding, inputs)).toThrow(EvaluationError);
  });

  it("matches the clamp and interpolate helpers that JavaScript runs", () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(interpolate(60, [0, 120], [180, 64])).toBe(122);
    expect(interpolate(-10, [0, 120], [180, 64])).toBe(180);
    expect(interpolate(240, [0, 120], [180, 64], "extend")).toBe(-52);
    expect(interpolate(5, [], [])).toBeNaN();
    expect(interpolate(5, [1], [7])).toBe(7);
    expect(interpolate(5, [2, 2], [3, 9], "extend")).toBe(9);
  });

  it("reads time in seconds and names unknown signals with 0", () => {
    expect(time.seconds).toBeCloseTo(performance.now() / 1000, 0);
    const plain = { x: 1 };
    expect(placed(plain)).toBe(plain);
    expect(bound(["s", 0, "y"], [plain], [2])).toEqual({
      $derive: ["s", 0, "y"],
      sources: [0],
      params: [2],
    });
  });
});

describe("the placement pass", () => {
  it("lowers attributes that read signals and places their sources", () => {
    const { code, warnings } = place(
      "  const x = $derived(card.translation.x * 2);\n",
      "<zstack {@attach card} opacity={1 - Math.abs(x) / 300} offset={{ x, y: 0 }}></zstack>",
    );
    expect(warnings).toEqual([]);
    expect(code).toContain(
      'import { bound as __sveltenativeBound, placed as __sveltenativePlaced } from "@sveltenative/swiftui/signals";',
    );
    expect(code).toContain("const card = __sveltenativePlaced(drag());");
    expect(code).toContain(
      'const __sveltenativeDerived_x = $derived(__sveltenativeBound(["*",["s",0,"translation.x"],2], [card], []));',
    );
    expect(code).toContain(
      'opacity={__sveltenativeBound(["-",1,["/",["abs",["p",0]],300]], [], [__sveltenativeDerived_x])}',
    );
    expect(code).toContain(
      'offset={__sveltenativeBound(["obj","x",["p",0],"y",0], [], [__sveltenativeDerived_x])}',
    );
  });

  it("passes values that JavaScript owns as parameters", () => {
    const { code } = place(
      "",
      "<zstack {@attach card} rotation={card.translation.x / 20 + k * 90}></zstack>",
    );
    expect(code).toContain(
      'rotation={__sveltenativeBound(["+",["/",["s",0,"translation.x"],20],["p",0]], [card], [k * 90])}',
    );
  });

  it("passes a name that a branch reads as a parameter", () => {
    const { code } = place(
      "",
      "<zstack {@attach card} rotation={card.active ? k : 0}></zstack>",
    );
    expect(code).toContain(
      'rotation={__sveltenativeBound(["?",["s",0,"active"],["p",0],0], [card], [k])}',
    );
  });

  it("passes a lowered $derived of plain names in a branch", () => {
    const { code, warnings } = place(
      "  const x = $derived(card.translation.x * k);\n",
      "<zstack {@attach card} rotation={card.active ? x : 0}></zstack>",
    );
    expect(warnings).toEqual([]);
    expect(code).toContain(
      'rotation={__sveltenativeBound(["?",["s",0,"active"],["p",0],0], [card], [__sveltenativeDerived_x])}',
    );
  });

  it("keeps a $derived out of a branch when it computes a value in JavaScript", () => {
    const { code, warnings } = place(
      "  let item = $state<{ width: number } | null>(null);\n  const x = $derived(card.translation.x / item!.width);\n",
      "<zstack {@attach card} opacity={item != null && card.active ? x : 0}></zstack>",
    );
    expect(code).toContain("const card = drag();");
    expect(warnings[0]).toContain(
      "it computes x in a branch that might not run",
    );
  });

  it("expands a shorthand attribute", () => {
    const { code } = place(
      "  const opacity = $derived(card.active ? 0.5 : 1);\n",
      "<zstack {@attach card} {opacity}></zstack>",
    );
    expect(code).toContain("opacity={__sveltenativeDerived_opacity}");
  });

  it("lowers $derived.by with a single expression, the environment, time, and helpers", () => {
    const { code } = place(
      "  const lift = $derived.by(() => interpolate(page.y, [0, 120], [env.safeAreaInsets.top, 0]));\n",
      "<vstack {@attach page} offset={{ x: 0, y: lift }} rotation={time.seconds * 10} height={clamp(page.y, 0, env.viewportHeight)}></vstack>",
    );
    expect(code).toContain(
      '$derived(__sveltenativeBound(["interpolate",["s",0,"y"],["arr",0,120],["arr",["e","safeAreaInsets.top"],0],"clamp"], [page], []))',
    );
    expect(code).toContain(
      'rotation={__sveltenativeBound(["*",["t"],10], [], [])}',
    );
    expect(code).toContain(
      'height={__sveltenativeBound(["clamp",["s",0,"y"],0,["e","viewportHeight"]], [page], [])}',
    );
  });

  it("leaves expressions without signals alone", () => {
    const { code, warnings } = place(
      "",
      "<zstack {@attach card} opacity={env.viewportWidth > 600 ? 1 : 0.5} rotation={k}></zstack>",
    );
    expect(warnings).toEqual([]);
    expect(code).toContain(
      "opacity={env.viewportWidth > 600 ? 1 : 0.5} rotation={k}",
    );
  });

  it("keeps reads in handlers, onend, and quiet functions in JavaScript without a warning", () => {
    const { code, warnings } = place(
      "  const report = () => console.log(card.translation.x);\n  const done = drag({ onend: () => console.log(done.translation.x) });\n",
      "<zstack {@attach card} {@attach done} ontap={() => report()} ondoubletap={() => console.log(page.y)}></zstack>",
    );
    expect(warnings).toEqual([]);
    expect(code).toContain("const card = __sveltenativePlaced(drag());");
    expect(code).toContain("const done = __sveltenativePlaced(drag({");
  });

  it.each([
    [
      "text",
      "",
      "<txt>{card.translation.x}</txt>",
      "shows it as text, which updates in JavaScript",
    ],
    [
      "a block",
      "",
      "{#if card.active}<txt>Dragging</txt>{/if}",
      "uses it in {#if}, which runs in JavaScript",
    ],
    [
      "an effect",
      "  $effect(() => console.log(card.translation.x));\n",
      "",
      "reads it in an effect, which runs in JavaScript",
    ],
    [
      "a function the template calls",
      "  function where() { return card.translation.x; }\n",
      "<txt>{where()}</txt>",
      "reads it in a function that template code or a $derived can call",
    ],
    [
      "a closure the pass can't follow",
      "  let where = () => card.translation.x;\n",
      "<txt>{where()}</txt>",
      "reads it in a function that template code or a $derived can call",
    ],
    [
      "an object method",
      "  const where = { x() { return card.translation.x; } };\n",
      "<txt>{where.x()}</txt>",
      "reads it in a function that template code or a $derived can call",
    ],
    [
      "a function passed on as a value",
      "  const where = () => card.translation.x;\n  const alias = where;\n",
      "<txt>{alias()}</txt>",
      "reads it in a function that template code or a $derived can call",
    ],
    [
      "a function stored where template code can call it",
      "  const where = () => card.translation.x;\n  let holder = $state(() => 0);\n  function install() { holder = where; }\n",
      "<zstack ontap={install}></zstack><txt>{holder()}</txt>",
      "reads it in a function that template code or a $derived can call",
    ],
    [
      "a function that a lowered attribute calls",
      "  const lift = () => card.translation.y;\n",
      "<zstack {@attach card} opacity={card.translation.x / lift()}></zstack>",
      "reads it in a function that template code or a $derived can call",
    ],
    [
      "a branch that computes a value in JavaScript",
      "  const item = $state({ width: 1 });\n",
      "<zstack {@attach card} width={card.active && item.width}></zstack>",
      "it computes item.width in a branch that might not run",
    ],
    [
      "a $derived in a branch",
      "  let item = $state<{ width: number } | null>(null);\n  const { width } = $derived(item ?? { width: 0 });\n",
      "<zstack {@attach card} width={item != null && card.active ? width : 0}></zstack>",
      "it computes width in a branch that might not run",
    ],
    [
      "text around an expression",
      "",
      '<zstack {@attach card} label="x {card.translation.x}"></zstack>',
      "sets label in JavaScript",
    ],
    [
      "a template string",
      "",
      "<zstack {@attach card} rotation={`$" +
        "{card.translation.x}deg`}></zstack>",
      "sets rotation with an expression that can't run natively because it uses a template string",
    ],
    [
      "loose equality",
      "",
      "<zstack {@attach card} opacity={card.active == true ? 1 : 0}></zstack>",
      "it compares with ==, and only === and !== run natively",
    ],
    [
      "joined text",
      "",
      "<zstack {@attach card} label={card.translation.x + 'px'}></zstack>",
      "it joins text and a value with +",
    ],
    [
      "an unknown call",
      "",
      "<zstack {@attach card} rotation={Number(card.translation.x)}></zstack>",
      "it calls Number(), and only arithmetic, comparisons, Math functions, clamp, and interpolate run natively",
    ],
    [
      "a reserved attribute",
      "",
      "<zstack {@attach card} class={card.active ? 'a' : 'b'}></zstack>",
      "sets class, which Svelte Native resolves in JavaScript",
    ],
    [
      "an assigned $derived",
      "  let x = $derived(card.translation.x);\n  function zero() { x = 0; }\n",
      "<zstack {@attach card} rotation={x} ontap={zero}></zstack>",
      "the code assigns to x",
    ],
    [
      "a $derived.by with a body",
      "  const x = $derived.by(() => { return card.translation.x; });\n",
      "<zstack {@attach card} rotation={x}></zstack>",
      "x uses $derived.by with a function body",
    ],
    [
      "a {#key} block",
      "",
      "{#key card.active}<txt>Key</txt>{/key}",
      "uses it in {#key}, which runs in JavaScript",
    ],
    [
      "an {#await} block",
      "",
      "{#await card.active}<txt>Wait</txt>{:then value}<txt>{value}</txt>{:catch error}<txt>{error}</txt>{/await}",
      "uses it in {#await}, which runs in JavaScript",
    ],
    [
      "an {#each} default",
      "  const items = [{}];\n",
      "{#each items as { o = card.translation.x }}<txt>{o}</txt>{/each}",
      "uses it in {#each}, which runs in JavaScript",
    ],
    [
      "a snippet parameter's default",
      "",
      "{#snippet row(o = card.translation.x)}<txt>{o}</txt>{/snippet}{@render row()}",
      "uses it in {#snippet}, which runs in JavaScript",
    ],
    [
      "an {:then} default",
      "  const p = Promise.resolve({});\n",
      "{#await p then { o = card.translation.x }}<txt>{o}</txt>{/await}",
      "uses it in {#await}, which runs in JavaScript",
    ],
    [
      "an attachment",
      "  const watch = (value: unknown) => () => value;\n",
      "<zstack {@attach card} {@attach watch(card.translation.x)}></zstack>",
      "passes it to an attachment, which runs in JavaScript",
    ],
    [
      "the whole signal",
      "",
      "<zstack {@attach card} offset={card}></zstack>",
      "it uses card itself, and only its fields, such as card.translation.x, can run natively",
    ],
    [
      "an unknown field",
      "",
      "<zstack {@attach card} rotation={card.angle}></zstack>",
      "a drag signal has no field named angle",
    ],
    [
      "a computed key",
      "",
      "<zstack {@attach card} rotation={card.translation['x']}></zstack>",
      "it reads a field with a computed key",
    ],
    [
      "an array spread",
      "  const rest = [1];\n",
      "<zstack {@attach card} offset={[card.translation.x, ...rest]}></zstack>",
      "it builds an array with a spread or a hole",
    ],
    [
      "a spread call",
      "  const args = [1, 2];\n",
      "<zstack {@attach card} rotation={Math.max(card.translation.x, ...args)}></zstack>",
      "it spreads arguments into a call",
    ],
    [
      "clamp with too few arguments",
      "",
      "<zstack {@attach card} rotation={clamp(card.translation.x, 0)}></zstack>",
      "clamp takes a value, a minimum, and a maximum",
    ],
    [
      "an unsupported Math function",
      "",
      "<zstack {@attach card} rotation={Math.fround(card.translation.x)}></zstack>",
      "it calls Math.fround, which doesn't run natively",
    ],
  ])(
    "warns and keeps the source live when %s reads it",
    (_label, script, markup, reason) => {
      const { code, warnings } = place(script, markup);
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toMatch(/^\d+:\d+: This code reads /);
      expect(warnings[0]).toContain(reason);
      expect(warnings[0]).toContain(
        "so the drag sends its values to JavaScript on every frame.",
      );
      expect(code).toContain("const card = drag();");
    },
  );

  it("follows scope, so a shadowing name is not a signal", () => {
    const { code, warnings } = place(
      "  const items = [{ card: 1 }];\n",
      "{#each items as { card }}<txt>{card}</txt>{/each}<zstack {@attach page}></zstack>",
    );
    expect(warnings).toEqual([]);
    expect(code).toContain("const page = __sveltenativePlaced(scroll());");
  });

  it("follows scope through functions, loops, blocks, patterns, and snippets", () => {
    const { warnings } = place(
      "  function show(card: number) { return card; }\n  const arrow = ([card]: Array<number>) => card;\n  const fallback = ({ card = 1 }) => card;\n  const tail = (...card: Array<number>) => card;\n  for (const card of [1]) console.log(card);\n  for (let card = 0; card < 1; card++) console.log(card);\n  { const card = 2; console.log(card); }\n  class Box { card = 1; read() { return this.card; } }\n  console.log(show, arrow, fallback, tail, Box);\n",
      "{#snippet row(card: number)}<txt>{card}</txt>{/snippet}{#each [1] as card, index (card)}<txt>{card}{index}</txt>{/each}{#await Promise.resolve(1) then card}<txt>{card}</txt>{/await}<zstack {@attach card} rotation={card.translation.x}></zstack>{@render row(1)}",
    );
    expect(warnings).toEqual([]);
  });

  it("does nothing without the signals module", () => {
    const content =
      "<script>\n  let x = $state(0);\n</script>\n<txt>{x}</txt>\n";
    const code = new MagicString(content);
    expect(
      placeExecution(content, parse(content, { modern: true }), code),
    ).toEqual([]);
    expect(code.toString()).toBe(content);
  });

  const expressions: Array<
    [source: string, run: (card: DragState, page: ScrollState) => unknown]
  > = [
    ["card.translation.x / 20", (card) => card.translation.x / 20],
    [
      "1 - clamp(Math.abs(card.translation.x) / 300, 0, 0.6)",
      (card) => 1 - clamp(Math.abs(card.translation.x) / 300, 0, 0.6),
    ],
    ["card.active ? 1.05 : 1", (card) => (card.active ? 1.05 : 1)],
    [
      "Math.max(card.velocity.x, card.velocity.y) % 7",
      (card) => Math.max(card.velocity.x, card.velocity.y) % 7,
    ],
    [
      "interpolate(page.y, [0, 120], [180, 64])",
      (_card, page) => interpolate(page.y, [0, 120], [180, 64]),
    ],
    [
      "interpolate(page.y, [0, 60, 120], [1, 0.4, 0], 'extend')",
      (_card, page) => interpolate(page.y, [0, 60, 120], [1, 0.4, 0], "extend"),
    ],
    [
      "Math.round(card.translation.y) ** 2 - page.y",
      (card, page) => Math.round(card.translation.y) ** 2 - page.y,
    ],
    [
      "!card.active || page.y > 10",
      (card, page) => !card.active || page.y > 10,
    ],
    ["card.translation.x * -1", (card) => -card.translation.x],
    [
      "Math.hypot(card.translation.x, card.translation.y) <= 100",
      (card) => Math.hypot(card.translation.x, card.translation.y) <= 100,
    ],
    [
      "card.location.x === card.start.x",
      (card) => card.location.x === card.start.x,
    ],
    [
      "Math.atan2(card.translation.y, card.translation.x) * 180 / Math.PI",
      (card) =>
        (Math.atan2(card.translation.y, card.translation.x) * 180) / Math.PI,
    ],
  ];

  it.each(expressions)(
    "lowers %s to IR that agrees with JavaScript",
    (expression, run) => {
      const { code } = place(
        "",
        `<zstack {@attach card} {@attach page} opacity={${expression}}></zstack>`,
      );
      const binding = bindingOf(code, "opacity");
      let seed = 7;
      const random = (): number => {
        seed = (seed * 16_807) % 2_147_483_647;
        return Math.round(((seed / 2_147_483_647) * 800 - 400) * 4) / 4;
      };
      for (let index = 0; index < 200; index++) {
        const card = {
          active: index % 3 === 0,
          translation: { x: random(), y: random() },
          location: { x: random(), y: index % 5 },
          start: { x: index % 4 === 0 ? 1 : random(), y: random() },
          velocity: { x: random(), y: random() },
          predictedEnd: { x: random(), y: random() },
        };
        if (index % 4 === 0) card.location.x = 1;
        const page = { ...resting.scroll, y: random() / 2 };
        const expected = run(card, page);
        const actual = evaluate(binding, {
          source: (id) => (id === 1 ? card : page),
          environment: () => ({}),
          time: () => 0,
        });
        const settled =
          typeof expected === "number" && !Number.isFinite(expected)
            ? null
            : expected;
        if (typeof settled === "number") expect(actual).toBeCloseTo(settled, 9);
        else expect(actual).toEqual(settled);
      }
    },
  );
});

describe("signals at run time", () => {
  let unmount: (() => void) | undefined;

  beforeEach(() => {
    reset();
  });

  afterEach(() => {
    unmount?.();
    unmount = undefined;
  });

  it("evaluates a placed drag natively without a bridge op per frame", async () => {
    unmount = mountComponent(Card);
    flushSync();
    await settle();
    const card = byTestId("card");
    expect(card?.attributes.get("signals")).toMatchObject([
      { kind: "drag", live: false, end: true, release: "spring" },
    ]);
    const before = commits.length;
    for (let x = 0; x <= 100; x += 10) {
      drive(card, "drag", { active: true, translation: { x, y: x / 2 } });
      flushSync();
      await settle();
      expect(attribute(card, "rotation")).toBe(x / 20);
      expect(attribute(card, "offset")).toEqual({ x, y: x / 2 });
      expect(attribute(card, "opacity")).toBeCloseTo(
        1 - Math.min(x / 300, 0.6),
      );
    }
    expect(commits.length).toBe(before);
  });

  it("runs onend in JavaScript and feeds the result back into the binding", async () => {
    unmount = mountComponent(Card);
    flushSync();
    await settle();
    const card = byTestId("card");
    drive(card, "drag", { active: true, translation: { x: 200, y: 0 } });
    drive(
      card,
      "drag",
      { active: false, translation: { x: 200, y: 0 } },
      "end",
    );
    flushSync();
    await settle();
    expect(byTestId("ended")?.children[0]?.text).toBe("Ended at 200");
    expect(attribute(card, "offset")).toEqual({ x: 600, y: 0 });
    expect(attribute(card, "rotation")).toBe(30);
  });

  it("follows a placed scroll", async () => {
    unmount = mountComponent(Card);
    flushSync();
    await settle();
    const page = byTestId("page");
    drive(page, "scroll", { active: true, y: 60 });
    expect(attribute(byTestId("header"), "height")).toBe(122);
  });

  it("sends values to a live source", async () => {
    unmount = mountComponent(Live);
    flushSync();
    await settle();
    const card = byTestId("card");
    expect(card?.attributes.get("signals")).toMatchObject([{ live: true }]);
    drive(card, "drag", { active: true, translation: { x: 42, y: 0 } });
    flushSync();
    await settle();
    expect(byTestId("value")?.children[0]?.text).toBe("42");
    expect(attribute(card, "rotation")).toBe(4.2);
  });
});
