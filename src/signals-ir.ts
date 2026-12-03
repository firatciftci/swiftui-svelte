export type Value =
  | number
  | boolean
  | string
  | null
  | Array<Value>
  | { [key: string]: Value };

export type Expression =
  | number
  | boolean
  | string
  | null
  | ReadonlyArray<Expression>;

type Point = { x: number; y: number };

export type DragState = {
  active: boolean;
  translation: Point;
  location: Point;
  start: Point;
  velocity: Point;
  predictedEnd: Point;
};

export type ScrollState = {
  active: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  contentWidth: number;
  contentHeight: number;
};

const origin = { x: 0, y: 0 };
const restingDrag: DragState = {
  active: false,
  translation: origin,
  location: origin,
  start: origin,
  velocity: origin,
  predictedEnd: origin,
};
const restingScroll: ScrollState = {
  active: false,
  x: 0,
  y: 0,
  width: 0,
  height: 0,
  contentWidth: 0,
  contentHeight: 0,
};

export const resting = { drag: restingDrag, scroll: restingScroll };

export type Binding = {
  $derive: Expression;
  sources: Array<number>;
  params: Array<unknown>;
};

export type Inputs = {
  source: (id: number) => unknown;
  environment: () => unknown;
  time: () => number;
};

export const mathFunctions = new Map<string, number | null>([
  ["abs", 1],
  ["acos", 1],
  ["acosh", 1],
  ["asin", 1],
  ["asinh", 1],
  ["atan", 1],
  ["atan2", 2],
  ["atanh", 1],
  ["cbrt", 1],
  ["ceil", 1],
  ["cos", 1],
  ["cosh", 1],
  ["exp", 1],
  ["expm1", 1],
  ["floor", 1],
  ["hypot", null],
  ["log", 1],
  ["log10", 1],
  ["log1p", 1],
  ["log2", 1],
  ["max", null],
  ["min", null],
  ["pow", 2],
  ["round", 1],
  ["sign", 1],
  ["sin", 1],
  ["sinh", 1],
  ["sqrt", 1],
  ["tan", 1],
  ["tanh", 1],
  ["trunc", 1],
]);

export const binaryOperators = new Set([
  "+",
  "-",
  "*",
  "/",
  "%",
  "**",
  "<",
  "<=",
  ">",
  ">=",
  "===",
  "!==",
  "&&",
  "||",
  "??",
]);

export class EvaluationError extends Error {}

export function isBinding(value: unknown): value is Binding {
  return (
    typeof value === "object" &&
    value != null &&
    !Array.isArray(value) &&
    Object.hasOwn(value, "$derive")
  );
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function interpolate(
  value: number,
  input: ReadonlyArray<number>,
  output: ReadonlyArray<number>,
  extrapolate: "clamp" | "extend" = "clamp",
): number {
  const count = Math.min(input.length, output.length);
  if (count === 0) return NaN;
  if (count === 1) return output[0] ?? NaN;
  let index = 0;
  while (index < count - 2 && value > (input[index + 1] ?? 0)) index++;
  const from = input[index] ?? 0;
  const to = input[index + 1] ?? 0;
  const start = output[index] ?? 0;
  const end = output[index + 1] ?? 0;
  if (extrapolate === "clamp") {
    if (value <= (input[0] ?? 0)) return output[0] ?? 0;
    if (value >= (input[count - 1] ?? 0)) return output[count - 1] ?? 0;
  }
  if (to === from) return end;
  return start + ((value - from) / (to - from)) * (end - start);
}

function fail(message: string): never {
  throw new EvaluationError(message);
}

function numeric(value: Value): number {
  if (typeof value === "number") return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value === null) return 0;
  return fail(`expected a number, but found ${JSON.stringify(value)}`);
}

function isTruthy(value: Value): boolean {
  if (typeof value === "number") return value !== 0 && !Number.isNaN(value);
  if (typeof value === "string") return value !== "";
  if (typeof value === "boolean") return value;
  return value !== null;
}

function compare(left: Value, right: Value): [number, number] | null {
  if (typeof left === "string" && typeof right === "string") return null;
  return [numeric(left), numeric(right)];
}

function isEqual(left: Value, right: Value): boolean {
  if (typeof left === "object" && left !== null)
    return fail("=== compares numbers, strings, booleans, and null");
  if (typeof right === "object" && right !== null)
    return fail("=== compares numbers, strings, booleans, and null");
  return left === right;
}

function list(value: Value): Array<number> {
  if (!Array.isArray(value)) return fail("expected an array of numbers");
  return value.map((item) => numeric(item));
}

function binary(operator: string, left: Value, right: Value): Value {
  switch (operator) {
    case "+": {
      if (typeof left === "string" && typeof right === "string")
        return left + right;
      return numeric(left) + numeric(right);
    }
    case "-": {
      return numeric(left) - numeric(right);
    }
    case "*": {
      return numeric(left) * numeric(right);
    }
    case "/": {
      return numeric(left) / numeric(right);
    }
    case "%": {
      return numeric(left) % numeric(right);
    }
    case "**": {
      return numeric(left) ** numeric(right);
    }
    case "===": {
      return isEqual(left, right);
    }
    case "!==": {
      return !isEqual(left, right);
    }
  }
  const pair = compare(left, right);
  const [a, b] = pair ?? [left as string, right as string];
  switch (operator) {
    case "<": {
      return a < b;
    }
    case "<=": {
      return a <= b;
    }
    case ">": {
      return a > b;
    }
    default: {
      return a >= b;
    }
  }
}

function math(name: string, args: Array<number>): number {
  const [first = NaN, second = NaN] = args;
  switch (name) {
    case "atan2": {
      return Math.atan2(first, second);
    }
    case "pow": {
      return first ** second;
    }
    case "hypot": {
      return Math.hypot(...args);
    }
    case "max": {
      return Math.max(...args);
    }
    case "min": {
      return Math.min(...args);
    }
  }
  const unary = Reflect.get(Math, name) as (value: number) => number;
  return unary(first);
}

function lookup(value: unknown, path: string): Value {
  let current: unknown = value;
  for (const key of path.split(".")) {
    if (typeof current !== "object" || current == null) return null;
    current = Reflect.get(current, key);
  }
  return current === undefined ? null : (current as Value);
}

type Operation = (
  evaluator: Evaluator,
  operands: ReadonlyArray<Expression>,
) => Value;

function isOperation(
  expression: Expression,
): expression is ReadonlyArray<Expression> {
  return typeof expression === "object" && expression != null;
}

function indexOf(expression: Expression | undefined): number {
  return typeof expression === "number"
    ? expression
    : fail("has an operation without an index");
}

const operations = new Map<string, Operation>([
  [
    "s",
    (evaluator, [index, path]) => {
      const id = evaluator.binding.sources[indexOf(index)];
      if (id == null) return fail("reads a source that the binding lacks");
      return lookup(evaluator.inputs.source(id), String(path));
    },
  ],
  [
    "e",
    (evaluator, [path]) => lookup(evaluator.inputs.environment(), String(path)),
  ],
  ["t", (evaluator) => evaluator.inputs.time()],
  ["p", (evaluator, [index]) => evaluator.param(indexOf(index))],
  [
    "?",
    (evaluator, [test = null, yes = null, no = null]) =>
      evaluator.run(isTruthy(evaluator.run(test)) ? yes : no),
  ],
  [
    "&&",
    (evaluator, [left = null, right = null]) => {
      const value = evaluator.run(left);
      return isTruthy(value) ? evaluator.run(right) : value;
    },
  ],
  [
    "||",
    (evaluator, [left = null, right = null]) => {
      const value = evaluator.run(left);
      return isTruthy(value) ? value : evaluator.run(right);
    },
  ],
  [
    "??",
    (evaluator, [left = null, right = null]) =>
      evaluator.run(left) ?? evaluator.run(right),
  ],
  ["!", (evaluator, [value = null]) => !isTruthy(evaluator.run(value))],
  ["neg", (evaluator, [value = null]) => -numeric(evaluator.run(value))],
  ["pos", (evaluator, [value = null]) => numeric(evaluator.run(value))],
  [
    "clamp",
    (evaluator, [value = null, low = null, high = null]) =>
      clamp(
        numeric(evaluator.run(value)),
        numeric(evaluator.run(low)),
        numeric(evaluator.run(high)),
      ),
  ],
  [
    "interpolate",
    (evaluator, [value = null, input = null, output = null, mode = null]) =>
      interpolate(
        numeric(evaluator.run(value)),
        list(evaluator.run(input)),
        list(evaluator.run(output)),
        evaluator.run(mode) === "extend" ? "extend" : "clamp",
      ),
  ],
  [
    "obj",
    (evaluator, operands) => {
      const object: Record<string, Value> = {};
      for (let index = 0; index + 1 < operands.length; index += 2)
        object[String(operands[index])] = evaluator.run(
          operands[index + 1] ?? null,
        );
      return object;
    },
  ],
  [
    "arr",
    (evaluator, operands) => operands.map((operand) => evaluator.run(operand)),
  ],
]);

class Evaluator {
  readonly binding: Binding;
  readonly inputs: Inputs;

  constructor(binding: Binding, inputs: Inputs) {
    this.binding = binding;
    this.inputs = inputs;
  }

  run(expression: Expression): Value {
    if (!isOperation(expression)) return expression;
    const [head, ...operands] = expression;
    const operator = String(head);
    const operation = operations.get(operator);
    if (operation != null) return operation(this, operands);
    if (binaryOperators.has(operator))
      return binary(
        operator,
        this.run(operands[0] ?? null),
        this.run(operands[1] ?? null),
      );
    if (mathFunctions.has(operator))
      return math(
        operator,
        operands.map((operand) => numeric(this.run(operand))),
      );
    return fail(`has an unknown operation "${operator}"`);
  }

  param(index: number): Value {
    if (index < 0 || index >= this.binding.params.length)
      return fail("reads a parameter that the binding lacks");
    const value = this.binding.params[index];
    if (isBinding(value)) return new Evaluator(value, this.inputs).value();
    return (value ?? null) as Value;
  }

  value(): Value {
    return this.run(this.binding.$derive);
  }
}

function settled(value: Value): Value {
  if (typeof value === "number")
    return Number.isFinite(value) ? value + 0 : null;
  if (Array.isArray(value)) return value.map((item) => settled(item));
  if (typeof value === "object" && value !== null) {
    const object: Record<string, Value> = {};
    for (const [key, item] of Object.entries(value))
      object[key] = settled(item);
    return object;
  }
  return value;
}

export function evaluate(binding: Binding, inputs: Inputs): Value {
  return settled(new Evaluator(binding, inputs).value());
}
